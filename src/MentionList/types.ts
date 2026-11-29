import { EditorStyles, MentionUser } from "src/MentionListItem";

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
