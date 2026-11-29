/**
 * EditorUtils contains helper
 * functions for our Editor
 */

import React from 'react';

export type MentionKey = [number, number];

export interface MentionData {
  start: number;
  end: number;
  type: string;
  [key: string]: string | number;
}

export interface SelectionRange {
  start: number;
  end: number;
}

export interface MentionsWithInputText {
  map: Map<MentionKey, Record<string, string>>;
  newValue: string;
}

export const displayTextWithMentions = (
  inputText: string,
  formatMentionNode: (text: string, key: string) => React.ReactNode,
  extractionKey: string,
  displayKey: string,
): React.ReactNode[] | null => {
  /**
   * Use this function to parse mentions markup @[username](id) in the string value.
   */
  if (inputText === '') {
    return null;
  }
  const retLines = inputText.split('\n');
  const formattedText: React.ReactNode[] = [];
  retLines.forEach((retLine, rowIndex) => {
    const mentions = EU.findMentions(retLine, extractionKey, displayKey);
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
          const lastStr = retLine.substring(lastIndex); //remaining string
          formattedText.push(lastStr);
        }
      });
    } else {
      formattedText.push(retLine);
    }
    formattedText.push('\n');
  });
  return formattedText;
};

export const EU = {
  specialTagsEnum: {
    mention: 'mention',
    strong: 'strong',
    italic: 'italic',
    underline: 'underline',
  },
  isKeysAreSame: (src: MentionKey, dest: MentionKey): boolean =>
    src.toString() === dest.toString(),
  getLastItemInMap: <K, V>(map: Map<K, V>): [K, V] =>
    Array.from(map)[map.size - 1],
  getLastKeyInMap: <K, V>(map: Map<K, V>): K =>
    Array.from(map.keys())[map.size - 1],
  getLastValueInMap: <K, V>(map: Map<K, V>): V =>
    Array.from(map.values())[map.size - 1],
  updateRemainingMentionsIndexes: (
    map: Map<MentionKey, Record<string, string>>,
    { start, end }: SelectionRange,
    diff: number,
    shouldAdd: boolean,
  ): Map<MentionKey, Record<string, string>> => {
    var newMap = new Map(map);
    const keys = EU.getSelectedMentionKeys(newMap, { start, end });
    keys.forEach(key => {
      const newKey: MentionKey = shouldAdd
        ? [key[0] + diff, key[1] + diff]
        : [key[0] - diff, key[1] - diff];
      const value = newMap.get(key);
      newMap.delete(key);
      //ToDo+ push them in the same order.
      newMap.set(newKey, value!);
    });
    return newMap;
  },
  getSelectedMentionKeys: (
    map: Map<MentionKey, Record<string, string>>,
    { start, end }: SelectionRange,
  ): MentionKey[] => {
    // mention [2, 5],
    // selection [3, 6]
    const mantionKeys = [...map.keys()];
    const keys = mantionKeys.filter(
      ([a, b]) => EU.between(a, start, end) || EU.between(b, start, end),
    );
    return keys;
  },
  findMentionKeyInMap: (
    map: Map<MentionKey, Record<string, string>>,
    cursorIndex: number,
  ): MentionKey | undefined => {
    // const keys = Array.from(map.keys())
    // OR
    const keys = [...map.keys()];
    const key = keys.filter(([a, b]) => EU.between(cursorIndex, a, b))[0];
    return key;
  },
  addMenInSelection: (
    selection: SelectionRange,
    prevSelc: SelectionRange,
    mentions: Map<MentionKey, Record<string, string>>,
  ): SelectionRange => {
    /**
     * Both Mentions and Selections are 0-th index based in the strings
     * meaning their indexes in the string start from 0
     * While user made a selection automatically add mention in the selection.
     */
    const sel = { ...selection };
    mentions.forEach((value, [menStart, menEnd]) => {
      if (EU.diff(prevSelc.start, prevSelc.end) < EU.diff(sel.start, sel.end)) {
        //user selecting.
        if (EU.between(sel.start, menStart, menEnd)) {
          //move sel to the start of mention
          sel.start = menStart; //both men and selection is 0th index
        }
        if (EU.between(sel.end - 1, menStart, menEnd)) {
          //move sel to the end of mention
          sel.end = menEnd + 1;
        }
      } else {
        //previousSelection.diff > currentSelection.diff //user deselecting.
        if (EU.between(sel.start, menStart, menEnd)) {
          //deselect mention to the end of mention
          sel.start = menEnd + 1;
        }
        if (EU.between(sel.end, menStart, menEnd)) {
          //deselect mention to the start of mention
          sel.end = menStart;
        }
      }
    });
    return sel;
  },
  moveCursorToMentionBoundry: (
    selection: SelectionRange,
    prevSelc: SelectionRange,
    mentions: Map<MentionKey, Record<string, string>>,
    isTrackingStarted: boolean,
  ): SelectionRange => {
    /**
     * Both Mentions and Selections are 0-th index based in the strings
     * moveCursorToMentionBoundry will move cursor to the start
     * or to the end of mention based on user traverse direction.
     */

    const sel = { ...selection };
    if (isTrackingStarted) {
      return sel;
    }
    mentions.forEach((value, [menStart, menEnd]) => {
      if (prevSelc.start > sel.start) {
        //traversing Right -to- Left  <=
        if (EU.between(sel.start, menStart, menEnd)) {
          //move cursor to the start of mention
          sel.start = menStart;
          sel.end = menStart;
        }
      } else {
        //traversing Left -to- Right =>
        if (EU.between(sel.start - 1, menStart, menEnd)) {
          //move cursor to the end of selection
          sel.start = menEnd + 1;
          sel.end = menEnd + 1;
        }
      }
    });
    return sel;
  },
  between: (x: number, min: number, max: number): boolean =>
    x >= min && x <= max,
  sum: (x: number, y: number): number => x + y,
  diff: (x: number, y: number): number => Math.abs(x - y),
  isEmpty: (str: string): boolean => str === '',
  getMentionsWithInputText: (
    inputText: string,
    extractionKey: string,
    displayKey: string,
  ): MentionsWithInputText | null => {
    /**
     * translate provided string e.g. `Hey @mrazadar this is good work.`
     * populate mentions map with [start, end] : {...user}
     * translate inputText to desired format; `Hey @mrazadar this is good work.`
     */

    const map = new Map<MentionKey, Record<string, string>>();
    let newValue = '';

    if (inputText === '') {
      return null;
    }
    const retLines = inputText.split('\n');

    retLines.forEach((retLine, rowIndex) => {
      const mentions = EU.findMentions(retLine, extractionKey, displayKey);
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
          //indexes diff with the new formatted string.
          endIndexDiff = endIndexDiff + Math.abs(men.end - menEndIndex);
          //update last index
          lastIndex = men.end + 1;
          if (mentions.length - 1 === index) {
            const lastStr = retLine.substring(lastIndex); //remaining string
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
  },
  findMentions: (
    val: string,
    extractionKey: string,
    displayKey: string,
  ): MentionData[] => {
    /**
     * Both Mentions and Selections are 0-th index based in the strings
     * meaning their indexes in the string start from 0
     * findMentions finds starting and ending positions of mentions in the given text
     * @param val string to parse to find mentions
     * @returns list of found mentions
     */
    let reg = /@\[([^\]]+?)\]\(id:([^\]]+?)\)/gim;
    let indexes: MentionData[] = [];
    let match: RegExpExecArray | null;
    while ((match = reg.exec(val))) {
      indexes.push({
        start: match.index,
        end: reg.lastIndex - 1,
        [displayKey]: match[1],
        [extractionKey]: match[2],
        type: EU.specialTagsEnum.mention,
      });
    }
    return indexes;
  },
  whenTrue: (
    next: Record<string, unknown>,
    current: Record<string, unknown>,
    key: string,
  ): boolean => {
    /**
     * whenTrue function will be used to check the
     * boolean props for the component
     * @params {current, next, key}
     * @next: this.props
     * @current: nextProps
     * @key: key to lookup in both objects
     * and will only returns true. if nextProp is true
     * and nextProp is a different version/value from
     * previous prop
     */
    return !!(next[key] && next[key] !== current[key]);
  },
  displayTextWithMentions: displayTextWithMentions,
};

export default EU;
