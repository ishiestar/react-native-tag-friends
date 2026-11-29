import React from 'react';
import { Text, View, TouchableOpacity, StyleSheet, Image, StyleProp, ViewStyle, TextStyle } from 'react-native';

// Styles
const styles = StyleSheet.create({
  suggestionItem: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    width: '100%',
    backgroundColor: '#fff',
    color: 'rgba(0, 0, 0, 0.1)',
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.05)',
  },
  text: {
    alignSelf: 'center',
    marginLeft: 12,
    marginBottom: 4,
  },
  title: {
    fontSize: 16,
    marginEnd: 16,
    color: 'rgba(0, 0, 0, 0.8)',
  },
  thumbnailWrapper: {
    width: 35,
    height: 35,
  },
  thumbnailChar: {
    fontSize: 16,
  },
  wrapper: {
    width: 40,
    height: 40,
    borderRadius: 50,
    marginRight: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export interface MentionUser {
  id: string;
  username: string;
  avatar?: string;
  [key: string]: string | undefined;
}

export interface EditorStyles {
  mentionListItemWrapper?: StyleProp<ViewStyle>;
  mentionListItemTextWrapper?: StyleProp<ViewStyle>;
  mentionListItemTitle?: StyleProp<TextStyle>;
  mentionListItemUsername?: StyleProp<TextStyle>;
  mentionsListWrapper?: StyleProp<ViewStyle>;
  mainContainer?: StyleProp<ViewStyle>;
  editorContainer?: StyleProp<ViewStyle>;
  inputMaskTextWrapper?: StyleProp<ViewStyle>;
  inputMaskText?: StyleProp<TextStyle>;
  input?: StyleProp<TextStyle>;
}

export interface MentionListItemProps {
  item: MentionUser;
  index?: number;
  editorStyles: EditorStyles;
  displayKey: string;
  secondaryKey?: string;
  onSuggestionTap: (user: MentionUser) => void;
}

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
