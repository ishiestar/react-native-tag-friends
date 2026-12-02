import React from 'react';
import {
    View,
    TextInput,
    Text,
    Animated,
    Platform,
    ScrollView,
    Keyboard,
    EmitterSubscription,
    NativeSyntheticEvent,
    TextInputSelectionChangeEventData,
    StyleProp,
    ViewStyle,
} from 'react-native';
import { EditorProps, EditorState, MentionKey, MentionListRenderProps, MentionsWithInputText, SelectionRange, EditorStyles, MentionUser } from '../types';
import { EU } from '../EditorUtils';
import styles from './EditorStyles';
import MentionList from '../MentionList';

export class Editor extends React.Component<EditorProps, EditorState> {
    mentionsMap: Map<MentionKey, Record<string, string>>;
    // Synchronous mirror of state.inputText so duplicate onChangeText fires in
    // the same batch don't read stale prevText and shift mentionsMap twice.
    currentInputText: string;
    // Target selection during a one-shot cursor snap so stale pre-snap
    // onSelectionChange events do not overwrite state.selection.
    pendingForcedSelection: SelectionRange | null = null;
    isTrackingStarted: boolean;
    previousChar: string;
    menIndex: number;
    scroll: ScrollView | null = null;
    _keyboardDidHideSubscription: EmitterSubscription | null = null;

    constructor(props: EditorProps) {
        super(props);
        this.mentionsMap = new Map();
        const { msg, formattedMsg } = this.hydrateInitialValue(props.initialValue);
        this.state = {
            clearInput: props.clearInput,
            inputText: msg,
            formattedText: formattedMsg,
            keyword: '',
            textInputHeight: '',
            isTrackingStarted: false,
            suggestionRowHeight: new Animated.Value(0),
            triggerLocation: 'anywhere',
            trigger: '@',
            selection: {
                start: 0,
                end: 0,
            },
            menIndex: 0,
            showMentions: false,
            editorHeight: 72,
            scrollContentInset: { top: 0, bottom: 0, left: 0, right: 0 },
            placeholder: props.placeholder || 'Type something...',
        };
        this.currentInputText = msg;
        this.isTrackingStarted = false;
        this.previousChar = ' ';
        this.menIndex = 0;
    }

    /**
     * Parses initialValue markup into display text, populates mentionsMap,
     * and notifies the consumer's onChange callback.
     */
    hydrateInitialValue(initialValue?: string): {
        msg: string;
        formattedMsg: string | React.ReactNode[];
    } {
        if (!initialValue) {
            return { msg: '', formattedMsg: '' };
        }
        const { extractionKey = 'id', displayKey = 'username' } = this.props;
        const result = EU.getMentionsWithInputText(
            initialValue,
            extractionKey,
            displayKey,
        ) as MentionsWithInputText;
        this.mentionsMap = result.map;
        setTimeout(() => {
            this.sendMessageToFooter(result.newValue);
        });
        return {
            msg: result.newValue,
            formattedMsg: this.formatText(result.newValue),
        };
    }

    static getDerivedStateFromProps(
        nextProps: EditorProps,
        prevState: EditorState,
    ): Partial<EditorState> | null {
        if (nextProps.clearInput !== prevState.clearInput) {
            return { clearInput: nextProps.clearInput };
        }

        if (nextProps.showMentions && !prevState.showMentions) {
            const newInputText = `${prevState.inputText}${prevState.trigger}`;
            return {
                inputText: newInputText,
                showMentions: nextProps.showMentions,
            };
        }

        if (!nextProps.showMentions) {
            return {
                showMentions: nextProps.showMentions,
            };
        }
        return null;
    }

    _keyboardDidHide = () => {
        this.stopTracking();
    };

    componentDidMount() {
        this._keyboardDidHideSubscription = Keyboard.addListener('keyboardDidHide', this._keyboardDidHide);
    }

    componentWillUnmount() {
        this._keyboardDidHideSubscription?.remove();
    }

    componentDidUpdate(prevProps: EditorProps, prevState: EditorState) {
        if (this.state.inputText !== '' && this.state.clearInput) {
            this.currentInputText = '';
            this.setState({
                inputText: '',
                formattedText: '',
            });
            this.mentionsMap.clear();
        }
        if (prevState.inputText === '' && this.props.initialValue) {
            this.mentionsMap = new Map();
            const { msg, formattedMsg } = this.hydrateInitialValue(
                this.props.initialValue,
            );
            this.currentInputText = msg;
            this.setState({ inputText: msg, formattedText: formattedMsg });
        }

        if (EU.whenTrue(this.props as unknown as Record<string, unknown>, prevProps as unknown as Record<string, unknown>, 'showMentions')) {
            this.onChange(this.state.inputText, true);
        }
    }

    updateMentionsMap(selection: SelectionRange, count: number, shouldAdd: boolean): void {
        this.mentionsMap = EU.updateRemainingMentionsIndexes(
            this.mentionsMap,
            selection,
            count,
            shouldAdd,
        );
    }

    startTracking(menIndex: number): void {
        this.isTrackingStarted = true;
        this.menIndex = menIndex;
        this.setState({
            keyword: '',
            menIndex,
            isTrackingStarted: true,
        });
    }

    stopTracking(): void {
        this.isTrackingStarted = false;
        this.setState({
            isTrackingStarted: false,
        });
        this.props.onHideMentions();
    }

    updateSuggestions(lastKeyword: string): void {
        this.setState({
            keyword: lastKeyword,
        });
    }

    resetTextbox(): void {
        this.previousChar = ' ';
        this.stopTracking();
        this.setState({ textInputHeight: this.props.textInputMinHeight ?? '' });
    }

    identifyKeyword(inputText: string): void {
        /**
         * filter the mentions list
         * according to what user type with
         * @ char e.g. @billroy
         */
        if (this.isTrackingStarted) {
            let pattern: RegExp;
            if (this.state.triggerLocation === 'new-word-only') {
                pattern = new RegExp(
                    `\\B${this.state.trigger}[a-z0-9_-]+|\\B${this.state.trigger}`,
                    'gi',
                );
            } else {
                //anywhere
                pattern = new RegExp(
                    `\\${this.state.trigger}[a-z0-9_-]+|\\${this.state.trigger}`,
                    'i',
                );
            }
            const str = inputText.substring(this.menIndex);
            const keywordArray = str.match(pattern);
            if (keywordArray && !!keywordArray.length) {
                const lastKeyword = keywordArray[keywordArray.length - 1];
                this.updateSuggestions(lastKeyword);
            }
        }
    }

    /**
     * Opens mentions list if user starts typing @ in the string anywhere.
     * prevText is the text before the current edit, used to distinguish
     * insertion from deletion so we don't conflate missing characters
     * with whitespace and incorrectly stop tracking.
     */
    checkForMention(inputText: string, selection: SelectionRange, prevText: string): void {
        const isInsertion = inputText.length > prevText.length;

        // Re-trigger tracking when tracking is not active but an @ exists with no
        // word-separator between it and the end of the text (handles deletions of
        // the separator that was stopping tracking, e.g. deleting the space in
        // "@john |cursor").
        const lastSeparatorIndex = Math.max(
            inputText.lastIndexOf(' '),
            inputText.lastIndexOf('\n'),
        );
        const lastAtIndex = inputText.lastIndexOf('@');
        if (
            inputText.includes('@') &&
            !this.state.isTrackingStarted &&
            // Do not re-open suggestions for an '@' that already belongs to a committed mention.
            !EU.findMentionKeyInMap(this.mentionsMap, lastAtIndex) &&
            inputText.substring(lastAtIndex) ===
            inputText.substring(lastSeparatorIndex + 1)
        ) {
            this.startTracking(lastAtIndex);
            this.updateSuggestions(
                inputText.substring(lastAtIndex + 1),
            );
        }

        if (isInsertion) {
            // onChangeText fires before onSelectionChange, so selection still
            // reflects the cursor position *before* the character was inserted.
            // The just-typed character therefore sits at selection.start in the
            // new text.
            const menIndex = selection.start;
            const lastChar = inputText.slice(menIndex, menIndex + 1);
            const wordBoundry =
                this.state.triggerLocation === 'new-word-only'
                    ? this.previousChar.trim().length === 0
                    : true;

            if (lastChar === this.state.trigger && wordBoundry) {
                this.startTracking(menIndex);
            } else if (lastChar.trim() === '' && this.state.isTrackingStarted) {
                // A space or newline was explicitly typed — stop tracking.
                this.stopTracking();
            }

            this.previousChar = lastChar;
        } else {
            // Deletion: continue tracking as long as the '@' trigger is still
            // present at the position where tracking started. Only stop if it
            // was removed.
            if (
                this.isTrackingStarted &&
                (inputText.length <= this.menIndex ||
                    inputText[this.menIndex] !== this.state.trigger)
            ) {
                this.stopTracking();
            }
        }

        this.identifyKeyword(inputText);
    }

    getInitialAndRemainingStrings(
        inputText: string,
        menIndex: number,
    ): { initialStr: string; remStr: string } {
        /**
         * extractInitialAndRemainingStrings
         * this function extract the initialStr and remainingStr
         * at the point of new Mention string.
         * Also updates the remaining string if there
         * are any adjcent mentions text with the new one.
         */
        // Preserve preceding whitespace (including newlines) verbatim; only insert
        // a space when text immediately precedes '@'.
        let initialStr = inputText.substring(0, menIndex);
        if (initialStr.length > 0 && !/\s$/.test(initialStr)) {
            initialStr = initialStr + ' ';
        }
        /**
         * remove the characters adjcent with @ sign
         * and extract the remaining part, preserving leading newlines
         */
        const afterAt = inputText.substring(menIndex + 1);
        const wsIndex = afterAt.search(/\s/);
        // Strip a single leading space (onSuggestionTap re-inserts ' '), but keep
        // leading newlines intact so line breaks after a mention aren't collapsed.
        let remStr =
            wsIndex === -1
                ? ''
                : afterAt.substring(wsIndex).replace(/^ /, '');

        /**
         * check if there are any adjecent mentions
         * subtracted in current selection.
         * add the adjcent mentions
         * @tim@nic
         * add nic back
         */
        // Only check the replaced @keyword span (after '@' up to the separator)
        // for any adjacent mentions that were swallowed, avoiding initialStr and remStr.
        const adjMentStart = menIndex + 1;
        const adjMentEnd =
            wsIndex === -1 ? inputText.length - 1 : menIndex + wsIndex;
        if (adjMentEnd >= adjMentStart) {
            const mentionKeys = EU.getSelectedMentionKeys(
                this.mentionsMap,
                { start: adjMentStart, end: adjMentEnd },
            );
            mentionKeys.forEach(key => {
                remStr = `@${this.mentionsMap.get(key)![this.props.displayKey || 'username']
                    } ${remStr}`;
            });
        }
        return {
            initialStr,
            remStr,
        };
    }

    onSuggestionTap = (user: MentionUser): void => {
        /**
         * When user select a mention.
         * Add a mention in the string.
         * Also add a mention in the map
         */
        const { inputText, menIndex } = this.state;
        const { initialStr, remStr } = this.getInitialAndRemainingStrings(
            inputText,
            menIndex,
        );

        const username = `@${this.props.displayKey ? user[this.props.displayKey] : user.username
            }`;
        // Avoid inserting a trailing space right before a newline in remStr.
        const trailing = remStr.startsWith('\n') ? '' : ' ';
        const text = `${initialStr}${username}${trailing}${remStr}`;

        // Shift any existing mentions that appear after the '@' trigger by the
        // signed text length delta *before* inserting the new mention.
        const indexDelta = text.length - inputText.length;
        if (indexDelta !== 0) {
            this.updateMentionsMap(
                {
                    start: menIndex + 1,
                    end: inputText.length,
                },
                Math.abs(indexDelta),
                indexDelta > 0,
            );
        }

        // Insert the new mention and keep mentionsMap sorted by start index
        // so formatters always traverse mentions in string order.
        const menStartIndex = initialStr.length;
        const menEndIndex = menStartIndex + (username.length - 1);

        this.mentionsMap.set([menStartIndex, menEndIndex], user as Record<string, string>);
        this.mentionsMap = new Map(
            [...this.mentionsMap.entries()].sort(([a], [b]) => a[0] - b[0]),
        );

        const nextSelection = {
            start: menEndIndex + 1 + trailing.length,
            end: menEndIndex + 1 + trailing.length,
        };
        this.commitTextUpdate(text, nextSelection);
        this.stopTracking();
        this.sendMessageToFooter(text);
    };

    /**
     * Updates inputText/formattedText synchronously and, when snapping the cursor
     * (after mention deletion or insertion), applies a one-shot forcedSelection
     * prop before returning TextInput selection to uncontrolled mode.
     */
    commitTextUpdate(text: string, nextForcedSelection?: SelectionRange): void {
        this.currentInputText = text;
        const formattedText = this.formatText(text);
        if (!nextForcedSelection) {
            this.setState({ inputText: text, formattedText });
            return;
        }
        this.pendingForcedSelection = nextForcedSelection;
        this.setState(
            {
                inputText: text,
                formattedText,
                selection: nextForcedSelection,
                forcedSelection: nextForcedSelection,
            },
            () => {
                this.setState({ forcedSelection: undefined });
                requestAnimationFrame(() => {
                    this.pendingForcedSelection = null;
                });
            },
        );
    }

    handleSelectionChange = ({
        nativeEvent: { selection },
    }: NativeSyntheticEvent<TextInputSelectionChangeEventData>): void => {
        // Ignore stale native selection events emitted before a forced cursor snap settles.
        if (
            this.pendingForcedSelection &&
            (selection.start !== this.pendingForcedSelection.start ||
                selection.end !== this.pendingForcedSelection.end)
        ) {
            return;
        }
        this.pendingForcedSelection = null;
        const prevSelc = this.state.selection;
        let newSelc = { ...selection };
        if (newSelc.start !== newSelc.end) {
            /**
             * if user make or remove selection
             * Automatically add or remove mentions
             * in the selection.
             */
            newSelc = EU.addMenInSelection(newSelc, prevSelc, this.mentionsMap);
        }
        this.setState({ selection: newSelc });
    };

    formatMentionNode = (txt: string, key: string): React.ReactNode => (
        <Text key={key} style={styles.mention}>
            {txt}
        </Text>
    );

    /**
     * Traverses mentionsMap sorted by start index, interleaving plain text slices
     * with formatted mention outputs and appending any trailing text once at the end.
     */
    mapMentionsInText<T>(
        inputText: string,
        renderMention: (
            men: Record<string, string>,
            key: MentionKey,
            displayKey: string,
            extractionKey: string,
        ) => T,
    ): Array<string | T> {
        const parts: Array<string | T> = [];
        let lastIndex = 0;
        const { displayKey = 'username', extractionKey = 'id' } = this.props;
        const sortedMentions = [...this.mentionsMap.entries()].sort(
            ([a], [b]) => a[0] - b[0],
        );
        sortedMentions.forEach(([key, men]) => {
            const [start] = key;
            if (start < lastIndex) {
                return;
            }
            parts.push(inputText.substring(lastIndex, start));
            lastIndex = key[1] + 1;
            parts.push(renderMention(men, key, displayKey, extractionKey));
        });
        parts.push(inputText.substring(lastIndex));
        return parts;
    }

    formatText(inputText: string): string | React.ReactNode[] {
        /**
         * Format the Mentions
         * and display them with
         * the different styles
         */
        if (inputText === '' || !this.mentionsMap.size) {
            return inputText;
        }
        return this.mapMentionsInText(
            inputText,
            (men, [start, end], displayKey, extractionKey) =>
                this.formatMentionNode(
                    `@${men[displayKey]}`,
                    `${start}-${men[extractionKey]}-${end}`,
                ),
        );
    }

    formatTextWithMentions(inputText: string): string {
        if (inputText === '' || !this.mentionsMap.size) {
            return inputText;
        }
        return this.mapMentionsInText(
            inputText,
            (men, _key, displayKey, extractionKey) =>
                `@[${men[displayKey]}](id:${men[extractionKey]})`,
        ).join('');
    }

    sendMessageToFooter(text: string): void {
        this.props.onChange({
            displayText: text,
            text: this.formatTextWithMentions(text),
        });
    }

    /** Removes all mentions from mentionsMap whose bounds overlap the given range. */
    deleteMentionsInRange(range: SelectionRange): void {
        const mentionKeys = EU.getSelectedMentionKeys(this.mentionsMap, range);
        mentionKeys.forEach(mentionKey => {
            this.mentionsMap.delete(mentionKey);
        });
    }

    onChange = (inputText: string, fromAtBtn?: boolean): void => {
        // Ignore duplicate onChangeText events for the same text before setState commits.
        if (!fromAtBtn && inputText === this.currentInputText) {
            return;
        }
        let text = inputText;
        const prevText = this.currentInputText;
        let selection = { ...this.state.selection };
        if (fromAtBtn) {
            //update selection but don't set in state
            //it will be auto set by input
            selection.start = selection.start + 1;
            selection.end = selection.end + 1;
        }
        let nextForcedSelection: SelectionRange | undefined;
        if (text.length < prevText.length) {
            let charDeleted = Math.abs(text.length - prevText.length);
            const isCollapsedSelection = selection.start === selection.end;

            if (isCollapsedSelection) {
                // onChangeText fires before onSelectionChange, so selection.start
                // is the cursor position *before* the deletion; the deleted
                // character(s) sit immediately before selection.start.
                const deletedEndIndex = Math.max(0, selection.start - 1);
                const key = EU.findMentionKeyInMap(
                    this.mentionsMap,
                    deletedEndIndex,
                );
                if (key && key.length) {
                    this.mentionsMap.delete(key);
                    const initial = text.substring(0, key[0]);
                    // charDeleted characters inside [key[0], key[1]] were already
                    // removed by the input; slice off the remainder of the mention.
                    const afterMentionIndex = Math.max(
                        key[0],
                        key[1] + 1 - charDeleted,
                    );
                    text = initial + text.substring(afterMentionIndex);
                    charDeleted = key[1] - key[0] + 1;
                    // Snap the native cursor to the start of the deleted mention
                    // instead of letting TextInput keep the stale post-mention offset.
                    nextForcedSelection = { start: key[0], end: key[0] };
                } else if (charDeleted > 1) {
                    // Collapsed multi-char deletion (e.g. autocorrect/word delete)
                    // may overlap a mention earlier in the deleted span.
                    this.deleteMentionsInRange({
                        start: Math.max(0, selection.start - charDeleted),
                        end: deletedEndIndex,
                    });
                }
            } else {
                // Multi-char range selection deleted: selection.end is exclusive,
                // so subtract 1 to avoid matching a mention starting at selection.end.
                this.deleteMentionsInRange({
                    start: selection.start,
                    end: Math.max(selection.start, selection.end - 1),
                });
            }
            /**
             * update indexes on charcters remove
             * no need to worry about totalSelection End.
             * We already removed deleted mentions from the actual string.
             * */
            this.updateMentionsMap(
                {
                    start: selection.end,
                    end: prevText.length,
                },
                charDeleted,
                false,
            );
        } else {
            //update indexes on new charcter add

            let charAdded = Math.abs(text.length - prevText.length);
            this.updateMentionsMap(
                {
                    start: selection.end,
                    end: text.length,
                },
                charAdded,
                true,
            );
            /**
             * if user type anything on the mention
             * remove the mention from the mentions array
             * */
            if (selection.start === selection.end) {
                const key = EU.findMentionKeyInMap(
                    this.mentionsMap,
                    selection.start - 1,
                );
                if (key && key.length) {
                    this.mentionsMap.delete(key);
                }
            }
        }

        this.commitTextUpdate(text, nextForcedSelection);
        this.checkForMention(text, selection, prevText);

        this.sendMessageToFooter(text);
    };

    onContentSizeChange = (evt: { nativeEvent: { contentSize: { height: number; width: number } } }): void => {
        /**
         * this function will dynamically
         * calculate editor height w.r.t
         * the size of text in the input.
         */
        if (evt) {
            const androidTextHeight = 20.5;

            const height =
                Platform.OS === 'ios'
                    ? evt.nativeEvent.contentSize.height
                    : evt.nativeEvent.contentSize.height - androidTextHeight;
            let editorHeight = 40;
            editorHeight = editorHeight + height;
            this.setState({
                editorHeight,
            });
        }
    };

    renderEditor = (editorStyles: EditorStyles): React.ReactNode => (
        <View style={[styles.container, editorStyles.mainContainer]}>
            <ScrollView
                ref={scroll => {
                    this.scroll = scroll;
                }}
                onContentSizeChange={() => {
                    this.scroll?.scrollToEnd({ animated: true });
                }}
                style={[editorStyles.editorContainer]}>
                <View style={[{ height: this.state.editorHeight }]}>
                    <View
                        style={[
                            styles.formmatedTextWrapper,
                            editorStyles.inputMaskTextWrapper,
                        ]}>
                        {this.state.formattedText !== '' ? (
                            <Text style={[styles.formmatedText, editorStyles.inputMaskText]}>
                                {this.state.formattedText}
                            </Text>
                        ) : null}
                    </View>
                    <TextInput
                        ref={this.props.onRef}
                        style={[
                            styles.input,
                            editorStyles.input,
                            Platform.OS === 'android' ? styles.androidInputMask : null,
                        ]}
                        multiline
                        autoFocus={this.props.autoFocus}
                        numberOfLines={100}
                        value={this.state.inputText}
                        selection={this.state.forcedSelection}
                        onBlur={this.props.toggleEditor}
                        onChangeText={this.onChange}
                        selectionColor={'#000'}
                        onSelectionChange={this.handleSelectionChange}
                        placeholder={this.state.placeholder}
                        onContentSizeChange={this.onContentSizeChange}
                        scrollEnabled={false}
                    />
                </View>
            </ScrollView>
        </View>
    );

    renderMentionList = (mentionListProps: MentionListRenderProps): React.ReactNode =>
        this.props.renderMentionList ? (
            this.props.renderMentionList(mentionListProps)
        ) : (
            <MentionList
                displayKey={this.props.displayKey || 'username'}
                secondaryKey={this.props.secondaryKey}
                hideAvatar={this.props.hideAvatar}
                loading={this.props.loading}
                list={mentionListProps.list}
                keyword={this.state.keyword}
                isTrackingStarted={this.state.isTrackingStarted}
                onSuggestionTap={this.onSuggestionTap}
                editorStyles={this.props.editorStyles || {}}
            />
        );

    render() {
        const { props, state } = this;
        const { editorStyles = {} } = props;

        if (!props.showEditor) {
            return null;
        }

        const extractionKey = props.extractionKey || 'id';
        const mentionedIds = new Set(
            Array.from(this.mentionsMap.values()).map(u => u[extractionKey]),
        );
        const unmentionedList =
            props.excludeExistingMentions
                ? props.list.filter(user => !mentionedIds.has(user[extractionKey] ?? ''))
                : props.list;

        const mentionListProps: MentionListRenderProps = {
            list: unmentionedList,
            keyword: state.keyword,
            isTrackingStarted: state.isTrackingStarted,
            onSuggestionTap: this.onSuggestionTap.bind(this),
            editorStyles,
        };

        return (
            <View style={editorStyles.mainContainer as StyleProp<ViewStyle>}>
                {props.shouldShowMentionsBelow
                    ? null
                    : this.renderMentionList(mentionListProps)}
                {this.renderEditor(editorStyles)}
                {props.shouldShowMentionsBelow
                    ? this.renderMentionList(mentionListProps)
                    : null}
            </View>
        );
    }
}

export default Editor;