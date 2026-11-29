import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Animated,
  View,
  StyleSheet,
} from 'react-native';
import MentionListItem, { EditorStyles, MentionUser } from './MentionListItem';
import { isEmpty } from 'lodash';

// Styles
const styles = StyleSheet.create({
  container: {
    maxHeight: 300,
  },
  suggestionsPanelStyle: {},
  loaderContainer: {},
  mentionsListContainer: {
  },
});

export interface MentionListProps {
  keyword: string;
  isTrackingStarted: boolean;
  list: MentionUser[];
  loading?: boolean;
  displayKey: string;
  secondaryKey?: string;
  onSuggestionTap: (user: MentionUser) => void;
  editorStyles: EditorStyles;
}

export class MentionList extends React.PureComponent<MentionListProps> {
  previousChar: string;

  constructor(props: MentionListProps) {
    super(props);
    this.previousChar = ' ';
  }

  renderSuggestionsRow = ({ item }: { item: MentionUser }) => {
    return (
      <MentionListItem
        secondaryKey={this.props.secondaryKey}
        displayKey={this.props.displayKey}
        onSuggestionTap={this.props.onSuggestionTap}
        item={item}
        editorStyles={this.props.editorStyles}
      />
    );
  };

  render() {
    const { props } = this;
    const { keyword, isTrackingStarted } = props;

    const withoutAtKeyword = keyword.substring(1);
    const list = this.props.list;
    const suggestions =
      withoutAtKeyword !== ''
        ? list.filter(user => {
          return user[props.displayKey]
            ?.toLowerCase()
            .includes(withoutAtKeyword.toLowerCase());
        })
        : list;

    if (!isTrackingStarted) {
      return null;
    }
    if (!props.loading && isEmpty(suggestions)) return null;

    return (
      <Animated.View
        style={[
          { ...styles.suggestionsPanelStyle },
          this.props.editorStyles.mentionsListWrapper,
        ]}>
        <FlatList
          nestedScrollEnabled
          style={styles.mentionsListContainer}
          keyboardShouldPersistTaps={'always'}
          horizontal={false}
          ListEmptyComponent={
            props.loading ? (
              <View style={styles.loaderContainer}>
                <ActivityIndicator />
              </View>
            ) : null
          }
          data={suggestions}
          keyExtractor={(item, index) => `${item.id}-${index}`}
          renderItem={rowData => {
            return this.renderSuggestionsRow(rowData);
          }}
        />
      </Animated.View>
    );
  }
}

export default MentionList;
