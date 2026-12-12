import { describe, it, expect, vi } from 'vitest';
import { ApprovalWallet } from '../src/wallet';
import { freezeAction, freezeOprfRequest, OPRF_REQUEST_VALIDITY_SECONDS, walletPayload } from '../src/model';
const address = `0x${'a'.repeat(40)}`;
const other = `0x${'b'.repeat(40)}`;
const frozen = (chainId = 8453) => freezeAction({ domain: { name: 'Test', version: '1', chainId, verifyingContract: address }, types: { Action: [{ name: 'count', type: 'uint256' }] }, primaryType: 'Action', message: { count: '0' } });
function setup(chainId = 8453) {
    let accounts = [address];
    let chain: unknown = '0x2105';
    const listeners = new Map<string, (...args: unknown[]) => void>();
    const provider = {
        request: vi.fn(async ({ method }: {
            method: string;
            params?: unknown[];
        }) => {
            if (method === 'eth_accounts' || method === 'eth_requestAccounts')
                return accounts;
            if (method === 'eth_chainId')
                return chain;
            if (method === 'eth_signTypedData_v4')
                return `0x${'1'.repeat(130)}`;
            throw new Error('unsupported');
        }),
        on: (event: string, listener: (...args: unknown[]) => void) => { listeners.set(event, listener); },
        removeListener: (event: string) => { listeners.delete(event); },
    };
    const submit = vi.fn(async () => { });
    const wallet = new ApprovalWallet(frozen(chainId), address, () => true, submit, vi.fn());
    return { wallet, provider, submit, listeners, setAccounts: (a: string[]) => { accounts = a; }, setChain: (c: unknown) => { chain = c; } };
}
describe('simulated wallet approval safety', () => {
    it.each([
        { label: 'same account', events: [['accountsChanged', [address]]] },
        { label: 'same account with different casing', events: [['accountsChanged', [`0x${'A'.repeat(40)}`]]] },
        { label: 'same numeric chain', events: [['chainChanged', 91342]] },
        { label: 'same hexadecimal chain', events: [['chainChanged', '0x164ce']] },
        { label: 'repeated identical account and chain notifications', events: [['accountsChanged', [address]], ['chainChanged', 91342], ['accountsChanged', [`0x${'A'.repeat(40)}`]], ['chainChanged', '0x164CE']] },
    ])('submits the exact frozen action once after $label during signing', async ({ events }) => {
        const s = setup(91342); s.setChain(91342);
        await s.wallet.connect(s.provider);
        const request = s.provider.request.getMockImplementation()!;
        s.provider.request.mockImplementation(async args => {
            if (args.method === 'eth_signTypedData_v4')
                for (const [event, value] of events) s.listeners.get(event as string)?.(value);
            return request(args);
        });
        await s.wallet.sign();
        expect(s.submit).toHaveBeenCalledExactlyOnceWith(address, `0x${'1'.repeat(130)}`, undefined);
        const calls = s.provider.request.mock.calls.filter(([args]) => args.method === 'eth_signTypedData_v4');
        expect(calls).toHaveLength(1);
        expect(calls[0][0].params).toEqual([address, walletPayload(frozen(91342))]);
        expect(s.wallet.address).toBe(address);
        await expect(s.wallet.sign()).rejects.toThrow();
        expect(s.submit).toHaveBeenCalledTimes(1);
    });
    it.each([
        { label: 'different account', events: [['accountsChanged', [other]]] },
        { label: 'account change then change back', events: [['accountsChanged', [other]], ['accountsChanged', [address]]] },
        { label: 'empty accounts', events: [['accountsChanged', []]] },
        { label: 'malformed account', events: [['accountsChanged', ['invalid-address']]] },
        { label: 'missing accounts', events: [['accountsChanged', undefined]] },
        { label: 'different chain', events: [['chainChanged', 1]] },
        { label: 'chain change then change back', events: [['chainChanged', 1], ['chainChanged', 91342]] },
        { label: 'malformed chain', events: [['chainChanged', '91342']] },
        { label: 'missing chain', events: [['chainChanged', undefined]] },
        { label: 'disconnect', events: [['disconnect', { code: 4900 }]] },
    ])('never submits after $label even if final account and chain match', async ({ events }) => {
        const s = setup(91342); s.setChain(91342);
        await s.wallet.connect(s.provider);
        const request = s.provider.request.getMockImplementation()!;
        s.provider.request.mockImplementation(async args => {
            if (args.method === 'eth_signTypedData_v4')
                for (const [event, value] of events) s.listeners.get(event as string)?.(value);
            return request(args);
        });
        await expect(s.wallet.sign()).rejects.toThrow();
        expect(s.submit).not.toHaveBeenCalled();
        expect(s.wallet.address).toBeUndefined();
    });
    // Installed WalletConnect returns a number; injected providers commonly return hex.
    it.each([91342, '0x164ce', '0x164CE'])('accepts GIWA chain result %s and preserves the numeric signing domain', async chain => {
        const s = setup(91342);
        s.setChain(chain);
        await s.wallet.connect(s.provider);
        expect(s.wallet.address).toBe(address);
        await s.wallet.sign();
        expect(s.submit).toHaveBeenCalledTimes(1);
        const sign = s.provider.request.mock.calls.find(([request]) => request.method === 'eth_signTypedData_v4')!;
        expect(JSON.parse(sign[0].params![1] as string).domain.chainId).toBe(91342);
        expect(s.provider.request.mock.calls.filter(([request]) => request.method === 'eth_chainId')).toHaveLength(3);
    });
    it.each([91343, '0x164cf', 0, -91342, 91342.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '91342', '0x', '0x164cg', null, undefined, true, {}])('rejects wrong or malformed chain result %s before signing', async chain => {
        const s = setup(91342);
        s.setChain(chain);
        await expect(s.wallet.connect(s.provider)).rejects.toThrow(/chain/i);
        expect(s.wallet.address).toBeUndefined();
        expect(s.provider.request.mock.calls.some(([request]) => request.method === 'eth_signTypedData_v4')).toBe(false);
        expect(s.submit).not.toHaveBeenCalled();
    });
    it('rejects a silently changed numeric chain after the wallet signature resolves', async () => {
        const s = setup(91342);
        s.setChain('0x164ce');
        await s.wallet.connect(s.provider);
        s.provider.request.mockImplementation(async ({ method }) => {
            if (method === 'eth_accounts') return [address];
            if (method === 'eth_chainId') return s.provider.request.mock.calls.some(([request]) => request.method === 'eth_signTypedData_v4') ? 91343 : 91342;
            return `0x${'1'.repeat(130)}`;
        });
        await expect(s.wallet.sign()).rejects.toThrow(/chain/i);
        expect(s.provider.request.mock.calls.some(([request]) => request.method === 'eth_signTypedData_v4')).toBe(true);
        expect(s.submit).not.toHaveBeenCalled();
    });
    it('submits exact frozen typed data once after account and chain rechecks', async () => {
        const s = setup();
        await s.wallet.connect(s.provider);
        await s.wallet.sign();
        expect(s.submit).toHaveBeenCalledTimes(1);
        expect(s.submit).toHaveBeenCalledWith(address, `0x${'1'.repeat(130)}`, undefined);
        const call = s.provider.request.mock.calls.find(([p]) => p.method === 'eth_signTypedData_v4')!;
        expect(JSON.parse(call[0].params![1] as string).message).toEqual({ count: '0' });
        expect(s.provider.request.mock.calls.filter(([p]) => p.method === 'eth_chainId').length).toBeGreaterThanOrEqual(3);
    });
    it.each(['accountsChanged', 'chainChanged', 'disconnect'])('does not submit after %s during signing', async (event) => {
        const s = setup();
        await s.wallet.connect(s.provider);
        s.provider.request.mockImplementation(async ({ method }) => {
            if (method === 'eth_accounts')
                return [address];
            if (method === 'eth_chainId')
                return '0x2105';
            s.listeners.get(event)?.();
            return `0x${'1'.repeat(130)}`;
        });
        await expect(s.wallet.sign()).rejects.toThrow();
        expect(s.submit).not.toHaveBeenCalled();
        expect(s.wallet.address).toBeUndefined();
    });
    it.each([4001, 4200, 4900])('keeps rejected/unsupported/disconnected signing unapproved (%s)', async (code) => {
        const s = setup();
        await s.wallet.connect(s.provider);
        s.provider.request.mockImplementation(async ({ method }) => {
            if (method === 'eth_accounts')
                return [address];
            if (method === 'eth_chainId')
                return '0x2105';
            throw Object.assign(new Error('private wallet detail'), { code });
        });
        await expect(s.wallet.sign()).rejects.toThrow();
        expect(s.submit).not.toHaveBeenCalled();
    });
    it('detects silent account changes after signing, even without provider events', async () => {
        const s = setup();
        await s.wallet.connect(s.provider);
        s.provider.request.mockImplementation(async ({ method }) => {
            if (method === 'eth_accounts')
                return s.provider.request.mock.calls.some(([p]) => p.method === 'eth_signTypedData_v4') ? [other] : [address];
            if (method === 'eth_chainId')
                return '0x2105';
            return `0x${'1'.repeat(130)}`;
        });
        await expect(s.wallet.sign()).rejects.toThrow();
        expect(s.submit).not.toHaveBeenCalled();
    });
    it('rejects wrong expected wallet and wrong chain without signing', async () => {
        const s = setup();
        s.setAccounts([other]);
        await expect(s.wallet.connect(s.provider)).rejects.toThrow(/wallet/i);
        s.setAccounts([address]);
        s.setChain('0x1');
        await expect(s.wallet.connect(s.provider)).rejects.toThrow(/chain/i);
        expect(s.submit).not.toHaveBeenCalled();
    });
    it('requires account/chain/disconnect event support from a compatible provider', async () => {
        const s = setup();
        await expect(s.wallet.connect({ request: s.provider.request })).rejects.toThrow(/events/i);
        expect(s.submit).not.toHaveBeenCalled();
    });
    it('does not retry an approval POST with an unknown server outcome', async () => {
        const s = setup();
        s.submit.mockRejectedValueOnce(new Error('network failed'));
        await s.wallet.connect(s.provider);
        await expect(s.wallet.sign()).rejects.toThrow();
        await expect(s.wallet.sign()).rejects.toThrow();
        expect(s.submit).toHaveBeenCalledTimes(1);
    });
    it('rejects a request that becomes stale while the signature is pending', async () => {
        const s = setup(); let current = true;
        const wallet = new ApprovalWallet(frozen(), address, () => current, s.submit, vi.fn());
        await wallet.connect(s.provider);
        const request = s.provider.request.getMockImplementation()!;
        s.provider.request.mockImplementation(async args => {
            if (args.method === 'eth_signTypedData_v4') current = false;
            return request(args);
        });
        await expect(wallet.sign()).rejects.toThrow(/request|changed/i);
        expect(s.submit).not.toHaveBeenCalled();
    });
    it('rejects malformed signature bytes even when wallet notifications are unchanged', async () => {
        const s = setup();
        await s.wallet.connect(s.provider);
        const request = s.provider.request.getMockImplementation()!;
        s.provider.request.mockImplementation(async args => args.method === 'eth_signTypedData_v4' ? '0x1234' : request(args));
        await expect(s.wallet.sign()).rejects.toThrow(/signature/i);
        expect(s.submit).not.toHaveBeenCalled();
    });
    it('does not sign an expired/rejected request or accept duplicate clicks', async () => {
        const s = setup();
        const wallet = new ApprovalWallet(frozen(), address, () => false, s.submit, vi.fn());
        await wallet.connect(s.provider);
        await expect(wallet.sign()).rejects.toThrow();
        expect(s.submit).not.toHaveBeenCalled();
        await s.wallet.connect(s.provider);
        await Promise.allSettled([s.wallet.sign(), s.wallet.sign()]);
        expect(s.submit).toHaveBeenCalledTimes(1);
    });
});

/*
 * The second prompt: where the service's OPRF network needs it, the same
 * wallet signs the OprfRequest right after the action, in one approval.
 */
describe('the OprfRequest, signed second in the same approval', () => {
    const NOW = 1_800_000_000;
    const template = () => freezeOprfRequest({
        domain: { name: 'TACEO:OPRF', version: '1' },
        types: { EIP712Domain: [{ name: 'name', type: 'string' }, { name: 'version', type: 'string' }], OprfRequest: [{ name: 'statement', type: 'string' }, { name: 'domainName', type: 'string' }, { name: 'scopeName', type: 'string' }, { name: 'deadline', type: 'uint256' }] },
        primaryType: 'OprfRequest',
        message: { statement: 'TACEO:OPRF Request', domainName: '한국어 서비스', scopeName: 'scope 😀' },
    }, 'scope 😀', '한국어 서비스');
    const ACTION_SIG = `0x${'1'.repeat(130)}`, OPRF_SIG = `0x${'2'.repeat(130)}`;
    function setupOprf(answers: { second?: unknown; onSecond?: (l: Map<string, (...a: unknown[]) => void>) => void; accountAfterSecond?: string } = {}) {
        const listeners = new Map<string, (...args: unknown[]) => void>();
        let signs = 0;
        const provider = {
            request: vi.fn(async ({ method }: { method: string; params?: unknown[] }) => {
                if (method === 'eth_accounts' || method === 'eth_requestAccounts')
                    return signs >= 2 && answers.accountAfterSecond ? [answers.accountAfterSecond] : [address];
                if (method === 'eth_chainId')
                    return '0x2105';
                if (method === 'eth_signTypedData_v4') {
                    signs++;
                    if (signs === 1)
                        return ACTION_SIG;
                    answers.onSecond?.(listeners);
                    if (answers.second instanceof Error)
                        throw answers.second;
                    return answers.second === undefined ? OPRF_SIG : answers.second;
                }
                throw new Error('unsupported');
            }),
            on: (event: string, listener: (...args: unknown[]) => void) => { listeners.set(event, listener); },
            removeListener: (event: string) => { listeners.delete(event); },
        };
        const submit = vi.fn(async () => { });
        const wallet = new ApprovalWallet(frozen(), address, () => true, submit, vi.fn(), template(), () => NOW);
        return { wallet, provider, submit };
    }
    it('asks twice -- the action, then the OprfRequest with a deadline 540 s ahead -- and submits both once', async () => {
        const s = setupOprf();
        await s.wallet.connect(s.provider);
        await s.wallet.sign();
        const calls = s.provider.request.mock.calls.filter(([a]) => a.method === 'eth_signTypedData_v4');
        expect(calls).toHaveLength(2);
        expect(calls[0][0].params).toEqual([address, walletPayload(frozen())]);
        expect(calls[1][0].params![0]).toBe(address);
        expect(JSON.parse(calls[1][0].params![1] as string)).toEqual({ ...template(), message: { ...template().message, deadline: NOW + OPRF_REQUEST_VALIDITY_SECONDS } });
        expect(s.submit).toHaveBeenCalledExactlyOnceWith(address, ACTION_SIG, { signature: OPRF_SIG, deadline: NOW + 540 });
    });
    it('submits nothing when the person declines the second prompt', async () => {
        const s = setupOprf({ second: Object.assign(new Error('declined'), { code: 4001 }) });
        await s.wallet.connect(s.provider);
        await expect(s.wallet.sign()).rejects.toThrow();
        expect(s.submit).not.toHaveBeenCalled();
    });
    it.each([[`0x${'2'.repeat(128)}`], ['not hex'], [null], [42]])('submits nothing for a second signature %j', async second => {
        const s = setupOprf({ second });
        await s.wallet.connect(s.provider);
        await expect(s.wallet.sign()).rejects.toThrow(/second request/);
        expect(s.submit).not.toHaveBeenCalled();
    });
    it('submits nothing when the account changes during the second prompt', async () => {
        const s = setupOprf({ onSecond: l => l.get('accountsChanged')?.([other]) });
        await s.wallet.connect(s.provider);
        await expect(s.wallet.sign()).rejects.toThrow();
        expect(s.submit).not.toHaveBeenCalled();
        expect(s.wallet.address).toBeUndefined();
    });
    it('submits nothing when the wallet reports another account after the second prompt', async () => {
        const s = setupOprf({ accountAfterSecond: other });
        await s.wallet.connect(s.provider);
        await expect(s.wallet.sign()).rejects.toThrow();
        expect(s.submit).not.toHaveBeenCalled();
    });
});
