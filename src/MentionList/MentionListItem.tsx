import React, { useCallback } from 'react';
import { Text, View, Pressable, Image } from 'react-native';
import { MentionListItemProps } from '../types';
import { mentionItemStyles as styles } from './styles';

interface AvatarProps {
  avatar?: string;
  displayName?: string;
}

const Avatar: React.FC<AvatarProps> = ({ avatar, displayName }) => {
  if (avatar) {
    return (
      <Image
        style={[styles.wrapper, styles.thumbnailWrapper]}
        resizeMode="cover"
        source={{ uri: avatar }}
      />
    );
  }

  const fallbackInitial = (displayName?.trim().charAt(0) || '?').toUpperCase();
  return (
    <View
      style={[
        styles.wrapper,
        styles.thumbnailWrapper,
        styles.avatarPlaceholder,
      ]}>
      <Text style={styles.thumbnailChar}>{fallbackInitial}</Text>
    </View>
  );
};

const MentionListItem: React.FC<MentionListItemProps> = React.memo(
  ({
    item: user,
    editorStyles,
    displayKey,
    secondaryKey,
    hideAvatar = false,
    onSuggestionTap,
  }) => {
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
        {hideAvatar ? null : (
          <Avatar avatar={user.avatar} displayName={user[displayKey]} />
        )}
        <View
          style={[
            styles.text,
            hideAvatar ? styles.textNoAvatar : null,
            editorStyles.mentionListItemTextWrapper,
          ]}>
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
