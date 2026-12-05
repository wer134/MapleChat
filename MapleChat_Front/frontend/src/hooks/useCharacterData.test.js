import { act, renderHook } from '@testing-library/react';
import { useCharacterData } from './useCharacterData';
import {
  fetchBasic,
  fetchEquipment,
  fetchAndroidEquipment,
  fetchAbility,
  fetchPropensity,
  fetchStat,
  fetchHyperStat,
} from '../api/characterApi';

jest.mock('../api/characterApi');

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

const basicData = (name) => ({ character_name: name, character_level: 280 });
const detailData = (name) => ({ character_name: name });
const detailApis = [
  fetchEquipment,
  fetchAndroidEquipment,
  fetchAbility,
  fetchPropensity,
  fetchStat,
  fetchHyperStat,
];

beforeEach(() => {
  jest.resetAllMocks();
  fetchBasic.mockImplementation(async (name) => basicData(name));
  detailApis.forEach((fetchData) => {
    fetchData.mockImplementation(async (name) => detailData(name));
  });
});

test('keeps the newest character when an earlier basic response arrives last', async () => {
  const earlierBasic = deferred();
  fetchBasic.mockImplementation((name) =>
    name === 'Alpha' ? earlierBasic.promise : Promise.resolve(basicData(name))
  );
  const addToHistory = jest.fn();
  const { result } = renderHook(() => useCharacterData(addToHistory));
  let earlierSearch;

  act(() => {
    earlierSearch = result.current.handleSearch('Alpha');
  });
  await act(async () => {
    await result.current.handleSearch('Beta');
  });
  await act(async () => {
    earlierBasic.resolve(basicData('Alpha'));
    await earlierSearch;
  });

  expect(result.current.characterInfo).toEqual(basicData('Beta'));
  expect(result.current.equipmentInfo).toEqual(detailData('Beta'));
  expect(addToHistory.mock.calls).toEqual([['Beta']]);
});

test('does not mix an earlier character\'s details into the latest search', async () => {
  const earlierEquipment = deferred();
  fetchEquipment.mockImplementation((name) =>
    name === 'Alpha' ? earlierEquipment.promise : Promise.resolve(detailData(name))
  );
  const { result } = renderHook(() => useCharacterData(jest.fn()));
  let earlierSearch;

  await act(async () => {
    earlierSearch = result.current.handleSearch('Alpha');
  });
  await act(async () => {
    await result.current.handleSearch('Beta');
  });
  await act(async () => {
    earlierEquipment.resolve(detailData('Alpha'));
    await earlierSearch;
  });

  expect(result.current.characterInfo).toEqual(basicData('Beta'));
  for (const key of [
    'equipmentInfo', 'androidInfo', 'abilityInfo',
    'propensityInfo', 'statInfo', 'hyperStatInfo',
  ]) {
    expect(result.current[key]).toEqual(detailData('Beta'));
  }
});

test('ignores earlier section failures after a newer search succeeds', async () => {
  const earlierEquipment = deferred();
  fetchEquipment.mockImplementation((name) =>
    name === 'Alpha' ? earlierEquipment.promise : Promise.resolve(detailData(name))
  );
  for (const fetchData of [fetchAbility, fetchPropensity, fetchStat, fetchHyperStat]) {
    fetchData.mockImplementation((name) =>
      name === 'Alpha'
        ? Promise.reject(new Error('Earlier request failed'))
        : Promise.resolve(detailData(name))
    );
  }
  const { result } = renderHook(() => useCharacterData(jest.fn()));
  let earlierSearch;

  await act(async () => {
    earlierSearch = result.current.handleSearch('Alpha');
  });
  await act(async () => {
    await result.current.handleSearch('Beta');
  });
  await act(async () => {
    earlierEquipment.reject(new Error('Earlier equipment request failed'));
    await earlierSearch;
  });

  for (const key of [
    'equipmentError', 'abilityError', 'propensityError', 'statError', 'hyperStatError',
  ]) {
    expect(result.current[key]).toBe(false);
  }
});

test.each(['basic', 'details'])(
  'an earlier %s failure does not stop a newer search or show its error',
  async (stage) => {
    const earlierResponse = deferred();
    const latestBasic = deferred();
    fetchBasic.mockImplementation((name) => {
      if (name === 'Beta') return latestBasic.promise;
      return stage === 'basic'
        ? earlierResponse.promise
        : Promise.resolve(basicData(name));
    });
    if (stage === 'details') {
      fetchAndroidEquipment.mockImplementation((name) =>
        name === 'Alpha' ? earlierResponse.promise : Promise.resolve(detailData(name))
      );
    }
    const { result } = renderHook(() => useCharacterData(jest.fn()));
    let earlierSearch;
    let latestSearch;

    await act(async () => {
      earlierSearch = result.current.handleSearch('Alpha');
    });
    act(() => {
      latestSearch = result.current.handleSearch('Beta');
    });
    await act(async () => {
      earlierResponse.reject(new Error('Earlier request failed'));
      await earlierSearch;
    });

    expect(result.current.loading).toBe(true);
    expect(result.current.error).toBeNull();
    await act(async () => {
      latestBasic.resolve(basicData('Beta'));
      await latestSearch;
    });
    expect(result.current.characterInfo).toEqual(basicData('Beta'));
    expect(result.current.loading).toBe(false);
  }
);

test.each(['basic', 'details'])(
  'stays on the home screen when pending %s arrive',
  async (stage) => {
    const response = deferred();
    if (stage === 'basic') {
      fetchBasic.mockReturnValue(response.promise);
    } else {
      fetchEquipment.mockReturnValue(response.promise);
    }
    const addToHistory = jest.fn();
    const { result } = renderHook(() => useCharacterData(addToHistory));
    let search;

    await act(async () => {
      search = result.current.handleSearch('Alpha');
    });
    act(() => {
      result.current.goHome();
    });
    await act(async () => {
      response.resolve(stage === 'basic' ? basicData('Alpha') : detailData('Alpha'));
      await search;
    });

    expect(result.current.characterInfo).toBeNull();
    expect(result.current.equipmentInfo).toBeNull();
    expect(result.current.statInfo).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.loading).toBe(false);
    if (stage === 'basic') expect(addToHistory).not.toHaveBeenCalled();
  }
);

const retryCases = [
  ['retryEquipment', fetchEquipment, 'equipmentInfo', 'equipmentError'],
  ['retryStat', fetchStat, 'statInfo', 'statError'],
  ['retryHyperStat', fetchHyperStat, 'hyperStatInfo', 'hyperStatError'],
  ['retryAbility', fetchAbility, 'abilityInfo', 'abilityError'],
  ['retryPropensity', fetchPropensity, 'propensityInfo', 'propensityError'],
];

describe.each(retryCases)('%s', (retryMethod, fetchData, infoKey, errorKey) => {
  test.each(['success', 'failure'])(
    'ignores a previous character\'s retry %s',
    async (outcome) => {
      const response = deferred();
      const { result } = renderHook(() => useCharacterData(jest.fn()));
      await act(async () => {
        await result.current.handleSearch('Alpha');
      });
      fetchData.mockImplementation((name) =>
        name === 'Alpha' ? response.promise : Promise.resolve(detailData(name))
      );
      let retry;
      act(() => {
        retry = result.current[retryMethod]();
      });
      await act(async () => {
        await result.current.handleSearch('Beta');
      });
      await act(async () => {
        if (outcome === 'success') response.resolve(detailData('Alpha'));
        else response.reject(new Error('Earlier retry failed'));
        await retry;
      });

      expect(result.current[infoKey]).toEqual(detailData('Beta'));
      expect(result.current[errorKey]).toBe(false);
    }
  );
});

test('does not resume a search or write history after unmounting', async () => {
  const response = deferred();
  fetchBasic.mockReturnValue(response.promise);
  const addToHistory = jest.fn();
  const { result, unmount } = renderHook(() => useCharacterData(addToHistory));
  let search;
  act(() => {
    search = result.current.handleSearch('Alpha');
  });
  unmount();
  await act(async () => {
    response.resolve(basicData('Alpha'));
    await search;
  });

  expect(addToHistory).not.toHaveBeenCalled();
  expect(fetchEquipment).not.toHaveBeenCalled();
});

test('still reports the active search failure and clears its loading state', async () => {
  fetchBasic.mockRejectedValue(new Error('Character not found'));
  const { result } = renderHook(() => useCharacterData(jest.fn()));
  await act(async () => {
    await result.current.handleSearch('Unknown');
  });

  expect(result.current.error).toBe('Character not found');
  expect(result.current.characterInfo).toBeNull();
  expect(result.current.loading).toBe(false);
});
