// 캐릭터 검색·모달 데이터 훅
import { useState, useCallback, useEffect, useRef } from 'react';
import {
  fetchBasic,
  fetchEquipment,
  fetchAndroidEquipment,
  fetchAbility,
  fetchPropensity,
  fetchStat,
  fetchHyperStat,
} from '../api/characterApi';

export function useCharacterData(addToHistory) {
  const searchVersion = useRef(0);
  const [characterName, setCharacterName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [characterInfo, setCharacterInfo] = useState(null);
  const [activeTooltip, setActiveTooltip] = useState({
    equipment: null,
    position: null,
    pinned: false,
  });
  const [isStatModalOpen, setIsStatModalOpen] = useState(false);
  const [isEquipmentModalOpen, setIsEquipmentModalOpen] = useState(false);
  const [isUnionViewerOpen, setIsUnionViewerOpen] = useState(false);

  const [equipmentInfo, setEquipmentInfo] = useState(null);
  const [equipmentError, setEquipmentError] = useState(false);
  const [androidInfo, setAndroidInfo] = useState(null);
  const [abilityInfo, setAbilityInfo] = useState(null);
  const [abilityError, setAbilityError] = useState(false);
  const [propensityInfo, setPropensityInfo] = useState(null);
  const [propensityError, setPropensityError] = useState(false);
  const [statInfo, setStatInfo] = useState(null);
  const [statError, setStatError] = useState(false);
  const [hyperStatInfo, setHyperStatInfo] = useState(null);
  const [hyperStatError, setHyperStatError] = useState(false);

  // 화면을 떠난 뒤 도착하는 검색·재시도 응답은 반영하지 않는다.
  useEffect(() => () => {
    searchVersion.current += 1;
  }, []);

  const clearForNewSearch = useCallback(() => {
    setError(null);
    setCharacterInfo(null);
    setActiveTooltip({ equipment: null, position: null, pinned: false });
    setIsStatModalOpen(false);
    setIsEquipmentModalOpen(false);
    setEquipmentInfo(null);
    setEquipmentError(false);
    setAndroidInfo(null);
    setAbilityInfo(null);
    setAbilityError(false);
    setPropensityInfo(null);
    setPropensityError(false);
    setStatInfo(null);
    setStatError(false);
    setHyperStatInfo(null);
    setHyperStatError(false);
  }, []);

  // eslint-disable-next-line no-unused-vars -- used in return, consumed by App.js
  const goHome = useCallback(() => {
    searchVersion.current += 1;
    clearForNewSearch();
    setLoading(false);
  }, [clearForNewSearch]);

  const handleSearch = useCallback(
    async (nameOverride) => {
      const searchName = (nameOverride ?? characterName).trim();
      if (!searchName) {
        setError('Please enter a character name');
        return;
      }

      const version = ++searchVersion.current;
      setLoading(true);
      clearForNewSearch();

      try {
        const basicData = await fetchBasic(searchName);
        if (version !== searchVersion.current) return;
        setCharacterInfo(basicData);
        addToHistory(searchName);

        const nameParam = searchName;

        const [equipmentRes, androidRes, abilityRes, propensityRes, statRes, hyperStatRes] =
          await Promise.all([
            fetchEquipment(nameParam).then((d) => ({ ok: true, data: d })).catch(() => ({ ok: false })),
            fetchAndroidEquipment(nameParam),
            fetchAbility(nameParam).then((d) => ({ ok: true, data: d })).catch(() => ({ ok: false })),
            fetchPropensity(nameParam).then((d) => ({ ok: true, data: d })).catch(() => ({ ok: false })),
            fetchStat(nameParam).then((d) => ({ ok: true, data: d })).catch(() => ({ ok: false })),
            fetchHyperStat(nameParam).then((d) => ({ ok: true, data: d })).catch(() => ({ ok: false })),
          ]);

        if (version !== searchVersion.current) return;

        if (equipmentRes.ok) {
          setEquipmentInfo(equipmentRes.data);
        } else {
          setEquipmentError(true);
        }
        setAndroidInfo(androidRes);

        if (abilityRes.ok) {
          setAbilityInfo(abilityRes.data);
        } else {
          setAbilityError(true);
        }
        if (propensityRes.ok) {
          setPropensityInfo(propensityRes.data);
        } else {
          setPropensityError(true);
        }
        if (statRes.ok) {
          setStatInfo(statRes.data);
        } else {
          setStatError(true);
        }
        if (hyperStatRes.ok) {
          setHyperStatInfo(hyperStatRes.data);
        } else {
          setHyperStatError(true);
        }
      } catch (err) {
        if (version === searchVersion.current) {
          setError(err.message || 'Search failed');
        }
      } finally {
        if (version === searchVersion.current) {
          setLoading(false);
        }
      }
    },
    [characterName, addToHistory, clearForNewSearch]
  );

  const retryStat = useCallback(async () => {
    if (!characterInfo) return;
    const version = searchVersion.current;
    setStatError(false);
    try {
      const data = await fetchStat(characterInfo.character_name);
      if (version !== searchVersion.current) return;
      setStatInfo(data);
    } catch {
      if (version === searchVersion.current) setStatError(true);
    }
  }, [characterInfo]);

  const retryHyperStat = useCallback(async () => {
    if (!characterInfo) return;
    const version = searchVersion.current;
    setHyperStatError(false);
    try {
      const data = await fetchHyperStat(characterInfo.character_name);
      if (version !== searchVersion.current) return;
      setHyperStatInfo(data);
    } catch {
      if (version === searchVersion.current) setHyperStatError(true);
    }
  }, [characterInfo]);

  const retryAbility = useCallback(async () => {
    if (!characterInfo) return;
    const version = searchVersion.current;
    setAbilityError(false);
    try {
      const data = await fetchAbility(characterInfo.character_name);
      if (version !== searchVersion.current) return;
      setAbilityInfo(data);
    } catch {
      if (version === searchVersion.current) setAbilityError(true);
    }
  }, [characterInfo]);

  const retryPropensity = useCallback(async () => {
    if (!characterInfo) return;
    const version = searchVersion.current;
    setPropensityError(false);
    try {
      const data = await fetchPropensity(characterInfo.character_name);
      if (version !== searchVersion.current) return;
      setPropensityInfo(data);
    } catch {
      if (version === searchVersion.current) setPropensityError(true);
    }
  }, [characterInfo]);

  const retryEquipment = useCallback(async () => {
    if (!characterInfo) return;
    const version = searchVersion.current;
    setEquipmentError(false);
    try {
      const data = await fetchEquipment(characterInfo.character_name);
      if (version !== searchVersion.current) return;
      setEquipmentInfo(data);
    } catch {
      if (version === searchVersion.current) setEquipmentError(true);
    }
  }, [characterInfo]);

  return {
    characterName,
    setCharacterName,
    loading,
    error,
    characterInfo,
    activeTooltip,
    setActiveTooltip,
    isStatModalOpen,
    setIsStatModalOpen,
    isEquipmentModalOpen,
    setIsEquipmentModalOpen,
    isUnionViewerOpen,
    setIsUnionViewerOpen,
    equipmentInfo,
    equipmentError,
    androidInfo,
    abilityInfo,
    abilityError,
    propensityInfo,
    propensityError,
    statInfo,
    statError,
    hyperStatInfo,
    hyperStatError,
    handleSearch,
    goHome,
    retryStat,
    retryHyperStat,
    retryAbility,
    retryPropensity,
    retryEquipment,
  };
}
