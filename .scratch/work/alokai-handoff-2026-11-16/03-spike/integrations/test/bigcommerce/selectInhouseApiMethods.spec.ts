import { inhouseApiMethods, selectInhouseApiMethods } from '../../src/bigcommerce';

describe('selectInhouseApiMethods', () => {
  it('enables nothing when the flag is unset or empty', () => {
    expect(selectInhouseApiMethods(undefined)).toEqual({});
    expect(selectInhouseApiMethods('')).toEqual({});
    expect(selectInhouseApiMethods(' , ')).toEqual({});
  });

  it('enables only the listed methods', () => {
    expect(selectInhouseApiMethods('getCart, getCategoryTree')).toEqual({
      getCart: inhouseApiMethods.getCart,
      getCategoryTree: inhouseApiMethods.getCategoryTree
    });
  });

  it('enables every implemented method for "all"', () => {
    expect(selectInhouseApiMethods('all')).toEqual(inhouseApiMethods);
  });

  it('ignores names without an in-house implementation', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    expect(selectInhouseApiMethods('getCart,getOrders,toString')).toEqual({ getCart: inhouseApiMethods.getCart });
    expect(warn).toHaveBeenCalledTimes(2);

    warn.mockRestore();
  });
});
