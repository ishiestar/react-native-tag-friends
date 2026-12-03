import type React from 'react';
import {
    TextInput,
    Animated,
    StyleProp,
    ViewStyle,
    TextStyle,
} from 'react-native';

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

export type MentionsMap = Map<MentionKey, Record<string, string>>;

export interface MentionsWithInputText {
    map: MentionsMap;
    newValue: string;
}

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
    hideAvatar?: boolean;
    onSuggestionTap: (user: MentionUser) => void;
}

export interface EditorProps {
    list: MentionUser[];
    initialValue?: string;
    clearInput?: boolean;
    onChange: (data: { displayText: string; text: string }) => void;
    showEditor?: boolean;
    displayKey?: string;
    extractionKey?: string;
    toggleEditor?: () => void;
    showMentions?: boolean;
    onHideMentions: () => void;
    editorStyles?: EditorStyles;
    placeholder?: string;
    renderMentionList?: (props: MentionListRenderProps) => React.ReactNode;
    loading?: boolean;
    autoFocus?: boolean;
    shouldShowMentionsBelow?: boolean;
    onRef?: React.Ref<TextInput>;
    secondaryKey?: string;
    textInputMinHeight?: number;
    excludeExistingMentions?: boolean;
    hideAvatar?: boolean;
}

export interface MentionListRenderProps {
    list: MentionUser[];
    keyword: string;
    isTrackingStarted: boolean;
    onSuggestionTap: (user: MentionUser) => void;
    editorStyles: EditorStyles;
}

export type TriggerLocation = 'anywhere' | 'new-word-only';

export interface EditorState {
    clearInput?: boolean;
    inputText: string;
    formattedText: string | React.ReactNode[];
    keyword: string;
    textInputHeight: string | number;
    isTrackingStarted: boolean;
    suggestionRowHeight: Animated.Value;
    triggerLocation: TriggerLocation;
    trigger: string;
    selection: SelectionRange;
    forcedSelection?: SelectionRange;
    menIndex: number;
    showMentions: boolean;
    editorHeight: number;
    scrollContentInset: { top: number; bottom: number; left: number; right: number };
    placeholder: string;
}

export interface MentionListProps {
    keyword: string;
    isTrackingStarted: boolean;
    list: MentionUser[];
    loading?: boolean;
    displayKey: string;
    secondaryKey?: string;
    hideAvatar?: boolean;
    onSuggestionTap: (user: MentionUser) => void;
    editorStyles: EditorStyles;
}