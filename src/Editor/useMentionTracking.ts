import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import { findMentionKeyInMap } from '../EditorUtils';
import { SelectionRange } from '../types';
import {
  DEFAULT_TRIGGER,
  DEFAULT_TRIGGER_LOCATION,
  identifyTrackingKeyword,
  MentionsMap,
} from './editorHelpers';

interface UseMentionTrackingParams {
  onHideMentions: () => void;
  trigger?: string;
  triggerLocation?: string;
}

interface CheckForMentionParams {
  inputText: string;
  selection: SelectionRange;
  prevText: string;
  mentionsMap: MentionsMap;
}

interface TrackingState {
  active: boolean;
  menIndex: number;
  previousChar: string;
}

interface UpdateTrackingParams {
  inputText: string;
  selection: SelectionRange;
  isInsertion: boolean;
  trigger: string;
  triggerLocation: string;
  trackingState: TrackingState;
  startTracking: (menIndex: number) => void;
  stopTracking: () => void;
}

const updateTrackingForEdit = ({
  inputText,
  selection,
  isInsertion,
  trigger,
  triggerLocation,
  trackingState,
  startTracking,
  stopTracking,
}: UpdateTrackingParams): void => {
  if (!isInsertion) {
    const triggerDeleted =
      inputText.length <= trackingState.menIndex ||
      inputText[trackingState.menIndex] !== trigger;
    if (trackingState.active && triggerDeleted) {
      stopTracking();
    }
    return;
  }

  // onChangeText fires before onSelectionChange, so the just-typed
  // character sits at selection.start in the new text.
  const menIndex = selection.start;
  const lastChar = inputText.slice(menIndex, menIndex + 1);
  const prevChar = trackingState.previousChar;
  trackingState.previousChar = lastChar;

  const isWordBoundary =
    triggerLocation !== 'new-word-only' || prevChar.trim().length === 0;

  if (lastChar === trigger && isWordBoundary) {
    startTracking(menIndex);
    return;
  }
  if (lastChar.trim() === '' && trackingState.active) {
    stopTracking();
  }
};

/**
 * Manages `@` mention tracking state, keyboard-dismiss reset, and keyword extraction.
 */
const useMentionTracking = ({
  onHideMentions,
  trigger = DEFAULT_TRIGGER,
  triggerLocation = DEFAULT_TRIGGER_LOCATION,
}: UseMentionTrackingParams) => {
  const [keyword, setKeyword] = useState('');
  const [isTrackingStarted, setIsTrackingStarted] = useState(false);

  // Grouped synchronous ref so onChange -> checkForMention -> identifyKeyword
  // always read consistent state within the same native event batch.
  const trackingRef = useRef<TrackingState>({
    active: false,
    menIndex: 0,
    previousChar: ' ',
  });

  // useRef ignores its initial value after mount; reassigning on every render
  // keeps stopTracking reading the latest prop without resubscribing listeners.
  const onHideMentionsRef = useRef(onHideMentions);
  onHideMentionsRef.current = onHideMentions;

  const startTracking = useCallback((menIndex: number) => {
    trackingRef.current.active = true;
    trackingRef.current.menIndex = menIndex;
    setKeyword('');
    setIsTrackingStarted(true);
  }, []);

  const stopTracking = useCallback(() => {
    trackingRef.current.active = false;
    setIsTrackingStarted(false);
    onHideMentionsRef.current();
  }, []);

  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidHide', stopTracking);
    return () => {
      subscription.remove();
    };
  }, [stopTracking]);

  const checkForMention = useCallback(
    ({
      inputText,
      selection,
      prevText,
      mentionsMap,
    }: CheckForMentionParams) => {
      // Re-trigger tracking if a trigger exists with no separator after it
      // (e.g. deleting the space after a typed '@john').
      const lastSeparatorIndex = Math.max(
        inputText.lastIndexOf(' '),
        inputText.lastIndexOf('\n'),
      );
      const lastTriggerIndex = inputText.lastIndexOf(trigger);
      if (
        lastTriggerIndex !== -1 &&
        !trackingRef.current.active &&
        !findMentionKeyInMap(mentionsMap, lastTriggerIndex) &&
        inputText.substring(lastTriggerIndex) ===
          inputText.substring(lastSeparatorIndex + 1)
      ) {
        startTracking(lastTriggerIndex);
        setKeyword(inputText.substring(lastTriggerIndex + 1));
      }

      updateTrackingForEdit({
        inputText,
        selection,
        isInsertion: inputText.length > prevText.length,
        trigger,
        triggerLocation,
        trackingState: trackingRef.current,
        startTracking,
        stopTracking,
      });

      if (!trackingRef.current.active) {
        return;
      }

      const lastKeyword = identifyTrackingKeyword({
        inputText,
        menIndex: trackingRef.current.menIndex,
        trigger,
        triggerLocation,
      });
      if (lastKeyword !== null) {
        setKeyword(lastKeyword);
      }
    },
    [startTracking, stopTracking, trigger, triggerLocation],
  );

  return {
    keyword,
    isTrackingStarted,
    trackingRef,
    stopTracking,
    checkForMention,
  };
};

export default useMentionTracking;
