import React from 'react';
import { Text, View, TouchableOpacity, StyleSheet, Image, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { MentionListItemProps, MentionUser } from '../types'
import { mentionItemStyles as styles } from './styles';

export class MentionListItem extends React.PureComponent<MentionListItemProps> {
  onSuggestionTap = (user: MentionUser, _hidePanel?: boolean): void => {
    this.props.onSuggestionTap(user);
  };

  render() {
    const {
      item: user,
      editorStyles,
      displayKey,
      secondaryKey,
    } = this.props;
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        style={[styles.suggestionItem, editorStyles.mentionListItemWrapper]}
        onPress={() => this.onSuggestionTap(user)}>
        <Image
          style={[styles.wrapper, styles.thumbnailWrapper]}
          resizeMode="cover"
          source={{ uri: user.avatar }}
        />
        <View style={[styles.text, editorStyles.mentionListItemTextWrapper]}>
          <Text style={[styles.title, editorStyles.mentionListItemTitle]}>
            {user[displayKey]}
          </Text>
          {secondaryKey ? (
            <Text
              style={[editorStyles.mentionListItemUsername]}>
              {user[secondaryKey]}
            </Text>
          ) : (
            <></>
          )}
        </View>
      </TouchableOpacity>
    );
  }
}

export default MentionListItem;
