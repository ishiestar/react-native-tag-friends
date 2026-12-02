import React from 'react';
import { MentionData, MentionKey, MentionsWithInputText, SelectionRange } from './types';

export const specialTagsEnum = {
  mention: 'mention',
  strong: 'strong',
  italic: 'italic',
  underline: 'underline',
} as const;

export type SpecialTag = (typeof specialTagsEnum)[keyof typeof specialTagsEnum];

const between = (x: number, min: number, max: number): boolean =>
  x >= min && x <= max;

const diff = (x: number, y: number): number => Math.abs(x - y);

export const isKeysAreSame = (
  src?: MentionKey,
  dest?: MentionKey,
): boolean => Boolean(src && dest && src[0] === dest[0] && src[1] === dest[1]);

export const getLastKeyInMap = <K, V>(map: Map<K, V>): K | undefined => {
  let lastKey: K | undefined;
  for (const key of map.keys()) {
    lastKey = key;
  }
  return lastKey;
};

/**
 * Both Mentions and Selections are 0-th index based in the strings,
 * meaning their indices in the string start from 0.
 * Finds starting and ending positions of mentions in the given text.
 */
export const findMentions = (
  val: string,
  extractionKey: string,
  displayKey: string,
): MentionData[] => {
  const reg = /@\[([^\]]+?)\]\(id:([^\]]+?)\)/gi;
  const indexes: MentionData[] = [];
  let match: RegExpExecArray | null;
  while ((match = reg.exec(val))) {
    indexes.push({
      start: match.index,
      end: reg.lastIndex - 1,
      [displayKey]: match[1],
      [extractionKey]: match[2],
      type: specialTagsEnum.mention,
    });
  }
  return indexes;
};

/**
 * Parses mentions markup `@[username](id:...)` in the string value into React nodes.
 */
export const displayTextWithMentions = (
  inputText: string,
  formatMentionNode: (text: string, key: string) => React.ReactNode,
  extractionKey: string,
  displayKey: string,
): React.ReactNode[] | null => {
  if (inputText === '') {
    return null;
  }
  const retLines = inputText.split('\n');
  const formattedText: React.ReactNode[] = [];
  retLines.forEach((retLine, rowIndex) => {
    const mentions = findMentions(retLine, extractionKey, displayKey);
    if (mentions.length) {
      let lastIndex = 0;
      mentions.forEach((men, index) => {
        const initialStr = retLine.substring(lastIndex, men.start);
        lastIndex = men.end + 1;
        formattedText.push(initialStr);
        const formattedMention = formatMentionNode(
          `@${men[displayKey]}`,
          `${index}-${men[extractionKey]}-${rowIndex}`,
        );
        formattedText.push(formattedMention);
        if (mentions.length - 1 === index) {
          const lastStr = retLine.substring(lastIndex);
          formattedText.push(lastStr);
        }
      });
    } else {
      formattedText.push(retLine);
    }
    if (rowIndex !== retLines.length - 1) {
      formattedText.push('\n');
    }
  });
  return formattedText;
};

export const getSelectedMentionKeys = (
  map: Map<MentionKey, Record<string, string>>,
  { start, end }: SelectionRange,
): MentionKey[] => {
  const keys: MentionKey[] = [];
  for (const key of map.keys()) {
    if (between(key[0], start, end) || between(key[1], start, end)) {
      keys.push(key);
    }
  }
  return keys;
};

export const updateRemainingMentionsIndexes = (
  map: Map<MentionKey, Record<string, string>>,
  { start, end }: SelectionRange,
  shiftAmount: number,
  shouldAdd: boolean,
): Map<MentionKey, Record<string, string>> => {
  const selectedKeys = new Set(getSelectedMentionKeys(map, { start, end }));
  // Rebuild the map in its original iteration order so shifting an earlier
  // mention never moves it behind later mentions.
  const newMap = new Map<MentionKey, Record<string, string>>();
  map.forEach((value, key) => {
    if (selectedKeys.has(key)) {
      const newKey: MentionKey = shouldAdd
        ? [key[0] + shiftAmount, key[1] + shiftAmount]
        : [key[0] - shiftAmount, key[1] - shiftAmount];
      newMap.set(newKey, value);
    } else {
      newMap.set(key, value);
    }
  });
  return newMap;
};

export const findMentionKeyInMap = (
  map: Map<MentionKey, Record<string, string>>,
  cursorIndex: number,
): MentionKey | undefined => {
  for (const key of map.keys()) {
    if (between(cursorIndex, key[0], key[1])) {
      return key;
    }
  }
  return undefined;
};

/**
 * Both Mentions and Selections are 0-th index based in the strings.
 * Automatically expands or shrinks selection to include full mentions.
 */
export const addMenInSelection = (
  selection: SelectionRange,
  prevSelc: SelectionRange,
  mentions: Map<MentionKey, Record<string, string>>,
): SelectionRange => {
  const sel = { ...selection };
  mentions.forEach((_value, [menStart, menEnd]) => {
    if (diff(prevSelc.start, prevSelc.end) < diff(sel.start, sel.end)) {
      // User selecting.
      if (between(sel.start, menStart, menEnd)) {
        sel.start = menStart;
      }
      if (between(sel.end - 1, menStart, menEnd)) {
        sel.end = menEnd + 1;
      }
    } else {
      // User deselecting.
      if (between(sel.start, menStart, menEnd)) {
        sel.start = menEnd + 1;
      }
      if (between(sel.end, menStart, menEnd)) {
        sel.end = menStart;
      }
    }
  });
  return sel;
};

/**
 * Moves cursor to the start or end of a mention based on user traverse direction.
 */
export const moveCursorToMentionBoundry = (
  selection: SelectionRange,
  prevSelc: SelectionRange,
  mentions: Map<MentionKey, Record<string, string>>,
  isTrackingStarted: boolean,
): SelectionRange => {
  const sel = { ...selection };
  if (isTrackingStarted) {
    return sel;
  }
  mentions.forEach((_value, [menStart, menEnd]) => {
    if (prevSelc.start > sel.start) {
      // Traversing Right-to-Left <=
      if (between(sel.start, menStart, menEnd)) {
        sel.start = menStart;
        sel.end = menStart;
      }
    } else {
      // Traversing Left-to-Right =>
      if (between(sel.start - 1, menStart, menEnd)) {
        sel.start = menEnd + 1;
        sel.end = menEnd + 1;
      }
    }
  });
  return sel;
};

/**
 * Translates provided markup string into display text and populates the mentions map.
 */
export const getMentionsWithInputText = (
  inputText: string,
  extractionKey: string,
  displayKey: string,
): MentionsWithInputText | null => {
  const map = new Map<MentionKey, Record<string, string>>();
  let newValue = '';

  if (inputText === '') {
    return null;
  }
  const retLines = inputText.split('\n');

  retLines.forEach((retLine, rowIndex) => {
    const mentions = findMentions(retLine, extractionKey, displayKey);
    if (mentions.length) {
      let lastIndex = 0;
      let endIndexDiff = 0;
      mentions.forEach((men, index) => {
        newValue = newValue.concat(retLine.slice(lastIndex, men.start));
        const username = `@${men[displayKey]}`;
        newValue = newValue.concat(username);
        const menEndIndex = men.start + (username.length - 1);
        map.set([men.start - endIndexDiff, menEndIndex - endIndexDiff], {
          [extractionKey]: men[extractionKey] as string,
          [displayKey]: men[displayKey] as string,
        });
        endIndexDiff = endIndexDiff + Math.abs(men.end - menEndIndex);
        lastIndex = men.end + 1;
        if (mentions.length - 1 === index) {
          const lastStr = retLine.substring(lastIndex);
          newValue = newValue.concat(lastStr);
        }
      });
    } else {
      newValue = newValue.concat(retLine);
    }
    if (rowIndex !== retLines.length - 1) {
      newValue = newValue.concat('\n');
    }
  });
  return {
    map,
    newValue,
  };
};

/**
 * Checks whether a boolean prop transitioned to true compared to the previous props.
 */
export const whenTrue = (
  next: Record<string, unknown>,
  current: Record<string, unknown>,
  key: string,
): boolean => Boolean(next[key] && next[key] !== current[key]);

export const EU = {
  specialTagsEnum,
  isKeysAreSame,
  getLastKeyInMap,
  updateRemainingMentionsIndexes,
  getSelectedMentionKeys,
  findMentionKeyInMap,
  addMenInSelection,
  moveCursorToMentionBoundry,
  getMentionsWithInputText,
  findMentions,
  whenTrue,
  displayTextWithMentions,
};

export default EU;
