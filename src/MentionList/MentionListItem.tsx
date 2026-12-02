import React, { useCallback } from 'react';
import { Text, View, Pressable, Image } from 'react-native';
import { MentionListItemProps } from '../types';
import { mentionItemStyles as styles } from './styles';

const MentionListItem: React.FC<MentionListItemProps> = React.memo(
  ({ item: user, editorStyles, displayKey, secondaryKey, onSuggestionTap }) => {
    const handlePress = useCallback(() => {
      onSuggestionTap(user);
    }, [onSuggestionTap, user]);

    return (
      <Pressable
        style={({ pressed }) => [
          styles.suggestionItem,
          editorStyles.mentionListItemWrapper,
          pressed && { opacity: 0.8 },
        ]}
        onPress={handlePress}>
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
            <Text style={[editorStyles.mentionListItemUsername]}>
              {user[secondaryKey]}
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  },
);

export default MentionListItem;
