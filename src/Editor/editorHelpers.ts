import {
  findMentionKeyInMap,
  getSelectedMentionKeys,
  updateRemainingMentionsIndexes,
} from '../EditorUtils';
import {
  MentionKey,
  MentionsMap,
  MentionUser,
  SelectionRange,
  TriggerLocation,
} from '../types';

export const DEFAULT_TRIGGER = '@';
export const DEFAULT_TRIGGER_LOCATION: TriggerLocation = 'anywhere';
export const INITIAL_EDITOR_HEIGHT = 72;

interface ExtractStringsParams {
  inputText: string;
  menIndex: number;
  mentionsMap: MentionsMap;
  displayKey: string;
}

interface MapMentionsParams<T> {
  inputText: string;
  mentionsMap: MentionsMap;
  renderMention: (men: Record<string, string>, key: MentionKey) => T;
}

interface BuildMentionsUpdateParams {
  user: MentionUser;
  inputText: string;
  menIndex: number;
  mentionsMap: MentionsMap;
  displayKey: string;
}

interface IdentifyKeywordParams {
  inputText: string;
  menIndex: number;
  trigger: string;
  triggerLocation: TriggerLocation;
}

interface FilterUsersParams {
  list: MentionUser[];
  mentionsMap: MentionsMap;
  extractionKey: string;
  excludeExistingMentions?: boolean;
}

interface DeleteMentionsParams {
  mentionsMap: MentionsMap;
  range: SelectionRange;
}

interface ApplyCollapsedDeletionParams {
  text: string;
  charDeleted: number;
  selection: SelectionRange;
  mentionsMap: MentionsMap;
}

interface ApplyDeletionParams {
  initialText: string;
  prevText: string;
  selection: SelectionRange;
  mentionsMap: MentionsMap;
}

interface ApplyInsertionParams {
  text: string;
  prevText: string;
  selection: SelectionRange;
  mentionsMap: MentionsMap;
}

const prependAdjacentMentions = (
  mentionsMap: MentionsMap,
  range: SelectionRange,
  displayKey: string,
  remStr: string,
): string => {
  if (range.end < range.start) {
    return remStr;
  }
  const mentionKeys = getSelectedMentionKeys(mentionsMap, range);
  return mentionKeys.reduceRight(
    (acc, key) => `@${mentionsMap.get(key)![displayKey]} ${acc}`,
    remStr,
  );
};

/**
 * Extracts text before and after the active `@keyword`, preserving preceding
 * whitespace/newlines and recovering any adjacent mentions swallowed by the keyword span.
 */
export const extractInitialAndRemainingStrings = ({
  inputText,
  menIndex,
  mentionsMap,
  displayKey,
}: ExtractStringsParams): { initialStr: string; remStr: string } => {
  const rawInitial = inputText.substring(0, menIndex);
  const initialStr =
    rawInitial.length > 0 && !/\s$/.test(rawInitial)
      ? `${rawInitial} `
      : rawInitial;

  const afterAt = inputText.substring(menIndex + 1);
  const wsIndex = afterAt.search(/\s/);
  // Strip a single leading space (onSuggestionTap re-inserts ' '), while keeping
  // leading newlines intact so line breaks after a mention aren't collapsed.
  const baseRemStr =
    wsIndex === -1 ? '' : afterAt.substring(wsIndex).replace(/^ /, '');

  // Only check the replaced @keyword span (after '@' up to the separator)
  // for any adjacent mentions that were swallowed, avoiding initialStr and remStr.
  const remStr = prependAdjacentMentions(
    mentionsMap,
    {
      start: menIndex + 1,
      end: wsIndex === -1 ? inputText.length - 1 : menIndex + wsIndex,
    },
    displayKey,
    baseRemStr,
  );

  return { initialStr, remStr };
};

/**
 * Traverses `mentionsMap` sorted by start index, interleaving plain text slices
 * with formatted mention outputs and appending trailing text once at the end.
 */
export const mapMentionsInText = <T>({
  inputText,
  mentionsMap,
  renderMention,
}: MapMentionsParams<T>): Array<string | T> => {
  const parts: Array<string | T> = [];
  let lastIndex = 0;
  const sortedMentions = [...mentionsMap.entries()].sort(
    ([a], [b]) => a[0] - b[0],
  );
  sortedMentions.forEach(([key, men]) => {
    const [start, end] = key;
    if (start < lastIndex) {
      return;
    }
    parts.push(inputText.substring(lastIndex, start));
    lastIndex = end + 1;
    parts.push(renderMention(men, key));
  });
  parts.push(inputText.substring(lastIndex));
  return parts;
};

/**
 * Builds the updated display text, shifted & sorted mentionsMap, and cursor
 * position after selecting a mention suggestion.
 */
export const buildMentionsTextUpdate = ({
  user,
  inputText,
  menIndex,
  mentionsMap,
  displayKey,
}: BuildMentionsUpdateParams): {
  text: string;
  nextMap: MentionsMap;
  nextSelection: SelectionRange;
} => {
  const { initialStr, remStr } = extractInitialAndRemainingStrings({
    inputText,
    menIndex,
    mentionsMap,
    displayKey,
  });

  const username = `@${user[displayKey]}`;
  const trailing = remStr.startsWith('\n') ? '' : ' ';
  const text = `${initialStr}${username}${trailing}${remStr}`;

  // Shift any existing mentions that appear after the '@' trigger by the
  // signed text length delta *before* inserting the new mention.
  const indexDelta = text.length - inputText.length;
  const shiftedMap =
    indexDelta !== 0
      ? updateRemainingMentionsIndexes(
          mentionsMap,
          { start: menIndex + 1, end: inputText.length },
          Math.abs(indexDelta),
          indexDelta > 0,
        )
      : new Map(mentionsMap);

  const menStartIndex = initialStr.length;
  const menEndIndex = menStartIndex + (username.length - 1);
  shiftedMap.set([menStartIndex, menEndIndex], user as Record<string, string>);

  const nextMap = new Map(
    [...shiftedMap.entries()].sort(([a], [b]) => a[0] - b[0]),
  );

  const cursorOffset = menEndIndex + 1 + trailing.length;
  return {
    text,
    nextMap,
    nextSelection: { start: cursorOffset, end: cursorOffset },
  };
};

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Extracts the active `@keyword` substring starting at `menIndex`, or null if no match.
 */
export const identifyTrackingKeyword = ({
  inputText,
  menIndex,
  trigger,
  triggerLocation,
}: IdentifyKeywordParams): string | null => {
  const escapedTrigger = escapeRegExp(trigger);
  const substring = inputText.substring(menIndex);

  if (triggerLocation === 'new-word-only') {
    const match = substring.match(
      new RegExp(`(?:^|\\s)(${escapedTrigger}[^\\s${escapedTrigger}]*)`),
    );
    return match?.[1] ?? null;
  }

  const match = substring.match(
    new RegExp(`${escapedTrigger}[^\\s${escapedTrigger}]*`),
  );
  return match?.[0] ?? null;
};

/**
 * Excludes users already present in `mentionsMap` when `excludeExistingMentions` is enabled.
 */
export const filterUnmentionedUsers = ({
  list,
  mentionsMap,
  extractionKey,
  excludeExistingMentions,
}: FilterUsersParams): MentionUser[] => {
  if (!excludeExistingMentions) {
    return list;
  }
  const mentionedIds = new Set(
    Array.from(mentionsMap.values()).map(u => u[extractionKey]),
  );
  return list.filter(user => !mentionedIds.has(user[extractionKey] ?? ''));
};

/**
 * Calculates dynamic editor container height from TextInput content height.
 */
export const calculateEditorHeight = (
  contentHeight: number,
  platformOS: string,
): number => {
  const androidTextHeight = 20.5;
  const height =
    platformOS === 'ios' ? contentHeight : contentHeight - androidTextHeight;
  return 40 + height;
};

const deleteMentionsInRange = ({
  mentionsMap,
  range,
}: DeleteMentionsParams): void => {
  const mentionKeys = getSelectedMentionKeys(mentionsMap, range);
  mentionKeys.forEach(mentionKey => {
    mentionsMap.delete(mentionKey);
  });
};

const applyCollapsedDeletion = ({
  text,
  charDeleted,
  selection,
  mentionsMap,
}: ApplyCollapsedDeletionParams): {
  text: string;
  charDeleted: number;
  nextForcedSelection?: SelectionRange;
} => {
  // onChangeText fires before onSelectionChange, so deleted char(s) sit before selection.start.
  const deletedEndIndex = Math.max(0, selection.start - 1);
  const key = findMentionKeyInMap(mentionsMap, deletedEndIndex);
  if (key?.length) {
    mentionsMap.delete(key);
    const afterMentionIndex = Math.max(key[0], key[1] + 1 - charDeleted);
    return {
      text: text.substring(0, key[0]) + text.substring(afterMentionIndex),
      charDeleted: key[1] - key[0] + 1,
      nextForcedSelection: { start: key[0], end: key[0] },
    };
  }
  if (charDeleted > 1) {
    deleteMentionsInRange({
      mentionsMap,
      range: {
        start: Math.max(0, selection.start - charDeleted),
        end: deletedEndIndex,
      },
    });
  }
  return { text, charDeleted };
};

/**
 * Deletes any mention affected by a backspace or range selection and shifts later mentions.
 */
export const applyDeletion = ({
  initialText,
  prevText,
  selection,
  mentionsMap,
}: ApplyDeletionParams): {
  text: string;
  nextMap: MentionsMap;
  nextForcedSelection?: SelectionRange;
} => {
  const workingMap = new Map(mentionsMap);
  let text = initialText;
  let charDeleted = Math.abs(text.length - prevText.length);
  let nextForcedSelection: SelectionRange | undefined;

  if (selection.start !== selection.end) {
    // Range selection.end is exclusive; subtract 1 to avoid matching an adjacent mention.
    deleteMentionsInRange({
      mentionsMap: workingMap,
      range: {
        start: selection.start,
        end: Math.max(selection.start, selection.end - 1),
      },
    });
  } else {
    ({ text, charDeleted, nextForcedSelection } = applyCollapsedDeletion({
      text,
      charDeleted,
      selection,
      mentionsMap: workingMap,
    }));
  }

  const nextMap = updateRemainingMentionsIndexes(
    workingMap,
    { start: selection.end, end: prevText.length },
    charDeleted,
    false,
  );

  return { text, nextMap, nextForcedSelection };
};

/**
 * Shifts mentions after an insertion and removes any mention edited in place.
 */
export const applyInsertion = ({
  text,
  prevText,
  selection,
  mentionsMap,
}: ApplyInsertionParams): MentionsMap => {
  const charAdded = Math.abs(text.length - prevText.length);
  const nextMap = updateRemainingMentionsIndexes(
    mentionsMap,
    { start: selection.end, end: text.length },
    charAdded,
    true,
  );
  if (selection.start !== selection.end) {
    return nextMap;
  }
  const key = findMentionKeyInMap(nextMap, selection.start - 1);
  if (key?.length) {
    nextMap.delete(key);
  }
  return nextMap;
};
