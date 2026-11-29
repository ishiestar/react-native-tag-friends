import {
    TextInput,
    Animated,
} from 'react-native';

import { SelectionRange } from '../EditorUtils';
import { EditorStyles, MentionUser } from '../MentionListItem';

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
}

export interface MentionListRenderProps {
    list: MentionUser[];
    keyword: string;
    isTrackingStarted: boolean;
    onSuggestionTap: (user: MentionUser) => void;
    editorStyles: EditorStyles;
}

export interface EditorState {
    clearInput?: boolean;
    inputText: string;
    formattedText: string | React.ReactNode[];
    keyword: string;
    textInputHeight: string | number;
    isTrackingStarted: boolean;
    suggestionRowHeight: Animated.Value;
    triggerLocation: string;
    trigger: string;
    selection: SelectionRange;
    menIndex: number;
    showMentions: boolean;
    editorHeight: number;
    scrollContentInset: { top: number; bottom: number; left: number; right: number };
    placeholder: string;
}
