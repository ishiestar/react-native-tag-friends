import { useCallback, useEffect, useRef, useState } from 'react';
import {
  NativeSyntheticEvent,
  TextInputSelectionChangeEventData,
} from 'react-native';
import { addMenInSelection } from '../EditorUtils';
import { SelectionRange } from '../types';
import { MentionsMap } from './editorHelpers';

/**
 * Manages TextInput selection tracking and one-shot cursor snapping after
 * mention deletion or insertion without keeping TextInput controlled during typing.
 */
const useForcedSelection = () => {
  const [forcedSelection, setForcedSelection] = useState<
    SelectionRange | undefined
  >(undefined);
  const selectionRef = useRef<SelectionRange>({ start: 0, end: 0 });
  const pendingRef = useRef<SelectionRange | null>(null);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const snapSelection = useCallback((nextSelection: SelectionRange) => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
    }
    selectionRef.current = nextSelection;
    pendingRef.current = nextSelection;
    setForcedSelection(nextSelection);

    // Wait one frame so native EditText/UITextView applies the cursor snap
    // before returning selection to uncontrolled mode.
    rafIdRef.current = requestAnimationFrame(() => {
      setForcedSelection(undefined);
      pendingRef.current = null;
      rafIdRef.current = null;
    });
  }, []);

  const handleSelectionChange = useCallback(
    (
      {
        nativeEvent: { selection },
      }: NativeSyntheticEvent<TextInputSelectionChangeEventData>,
      mentionsMap: MentionsMap,
    ) => {
      const pending = pendingRef.current;
      if (
        pending &&
        (selection.start !== pending.start || selection.end !== pending.end)
      ) {
        return;
      }
      pendingRef.current = null;

      let nextSelection: SelectionRange = { ...selection };
      if (nextSelection.start !== nextSelection.end) {
        nextSelection = addMenInSelection(
          nextSelection,
          selectionRef.current,
          mentionsMap,
        );
      }
      selectionRef.current = nextSelection;
    },
    [],
  );

  return {
    forcedSelection,
    selectionRef,
    snapSelection,
    handleSelectionChange,
  };
};

export default useForcedSelection;
