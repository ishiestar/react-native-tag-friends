import React, { useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  ListRenderItemInfo,
  View,
} from 'react-native';
import MentionListItem from './MentionListItem';
import { MentionListProps, MentionUser } from '../types';
import { mentionListStyles as styles } from './styles';

/**
 * Filters mention candidates against the active `@keyword` (case-insensitive).
 * Leading `@` is stripped from `keyword`; returns the full list when only `@`
 * has been typed.
 */
const filterSuggestions = (
  list: MentionUser[],
  keyword: string,
  displayKey: string,
): MentionUser[] => {
  const query = keyword.substring(1).toLowerCase();
  if (query === '') {
    return list;
  }
  return list.filter(user =>
    user[displayKey]?.toLowerCase().includes(query),
  );
};

const keyExtractor = (item: MentionUser, index: number): string =>
  `${item.id}-${index}`;

const MentionList: React.FC<MentionListProps> = React.memo(
  ({
    keyword,
    isTrackingStarted,
    list = [],
    loading,
    displayKey,
    secondaryKey,
    hideAvatar,
    onSuggestionTap,
    editorStyles,
  }) => {
    const suggestions = useMemo(
      () => filterSuggestions(list, keyword, displayKey),
      [list, keyword, displayKey],
    );

    const renderSuggestionRow = useCallback(
      ({ item }: ListRenderItemInfo<MentionUser>) => (
        <MentionListItem
          secondaryKey={secondaryKey}
          displayKey={displayKey}
          hideAvatar={hideAvatar}
          onSuggestionTap={onSuggestionTap}
          item={item}
          editorStyles={editorStyles}
        />
      ),
      [secondaryKey, displayKey, hideAvatar, onSuggestionTap, editorStyles],
    );

    if (!isTrackingStarted) {
      return null;
    }

    if (!loading && suggestions.length === 0) {
      return null;
    }

    return (
      <Animated.View
        style={[
          styles.suggestionsPanelStyle,
          editorStyles.mentionsListWrapper,
        ]}>
        <FlatList
          nestedScrollEnabled
          style={styles.mentionsListContainer}
          keyboardShouldPersistTaps="always"
          horizontal={false}
          ListEmptyComponent={
            loading ? (
              <View style={styles.loaderContainer}>
                <ActivityIndicator />
              </View>
            ) : null
          }
          data={suggestions}
          keyExtractor={keyExtractor}
          renderItem={renderSuggestionRow}
        />
      </Animated.View>
    );
  },
);

export default MentionList;
