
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
