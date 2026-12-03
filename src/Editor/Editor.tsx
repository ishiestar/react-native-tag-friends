import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleProp,
  Text,
  TextInput,
  TextInputSelectionChangeEventData,
  View,
  ViewStyle,
} from 'react-native';
import { getMentionsWithInputText } from '../EditorUtils';
import MentionList from '../MentionList';
import {
  EditorProps,
  MentionListRenderProps,
  MentionUser,
  SelectionRange,
} from '../types';
import {
  applyDeletion,
  applyInsertion,
  buildMentionsTextUpdate,
  calculateEditorHeight,
  DEFAULT_TRIGGER,
  DEFAULT_TRIGGER_LOCATION,
  filterUnmentionedUsers,
  INITIAL_EDITOR_HEIGHT,
  mapMentionsInText,
  MentionsMap,
} from './editorHelpers';
import styles from './EditorStyles';
import useForcedSelection from './useForcedSelection';
import useMentionTracking from './useMentionTracking';

const formatMentionNode = (txt: string, key: string): React.ReactNode => (
  <Text key={key} style={styles.mention}>
    {txt}
  </Text>
);

const Editor: React.FC<EditorProps> = ({
  list,
  initialValue,
  clearInput,
  onChange,
  showEditor,
  displayKey = 'username',
  extractionKey = 'id',
  toggleEditor,
  showMentions,
  onHideMentions,
  editorStyles = {},
  placeholder = 'Type something...',
  renderMentionList,
  loading,
  autoFocus,
  shouldShowMentionsBelow,
  onRef,
  secondaryKey,
  hideAvatar,
  excludeExistingMentions,
}) => {
  const [inputText, setInputText] = useState('');
  const [formattedText, setFormattedText] = useState<string | React.ReactNode[]>(
    '',
  );
  const [editorHeight, setEditorHeight] = useState(INITIAL_EDITOR_HEIGHT);

  const mentionsMapRef = useRef<MentionsMap>(new Map());
  // Synchronous mirror of inputText so duplicate onChangeText fires in
  // the same batch don't read stale prevText and shift mentionsMap twice.
  const currentInputTextRef = useRef('');
  const scrollRef = useRef<ScrollView | null>(null);
  const prevShowMentionsRef = useRef(false);
  const hydrationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // useRef ignores its initial value after mount; reassigning on every render
  // keeps stable callbacks/timers reading the latest prop without resetting effects.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const {
    keyword,
    isTrackingStarted,
    trackingRef,
    stopTracking,
    checkForMention,
  } = useMentionTracking({
    onHideMentions,
    trigger: DEFAULT_TRIGGER,
    triggerLocation: DEFAULT_TRIGGER_LOCATION,
  });

  const {
    forcedSelection,
    selectionRef,
    snapSelection,
    handleSelectionChange: processSelectionChange,
  } = useForcedSelection();

  const formatText = useCallback(
    (text: string): string | React.ReactNode[] => {
      if (text === '' || !mentionsMapRef.current.size) {
        return text;
      }
      return mapMentionsInText({
        inputText: text,
        mentionsMap: mentionsMapRef.current,
        renderMention: (men, [start, end]) =>
          formatMentionNode(
            `@${men[displayKey]}`,
            `${start}-${men[extractionKey]}-${end}`,
          ),
      });
    },
    [displayKey, extractionKey],
  );

  const sendMessageToFooter = useCallback(
    (text: string) => {
      const serialized =
        text === '' || !mentionsMapRef.current.size
          ? text
          : mapMentionsInText({
              inputText: text,
              mentionsMap: mentionsMapRef.current,
              renderMention: men =>
                `@[${men[displayKey]}](id:${men[extractionKey]})`,
            }).join('');
      onChangeRef.current({
        displayText: text,
        text: serialized,
      });
    },
    [displayKey, extractionKey],
  );

  const commitTextUpdate = useCallback(
    (text: string, nextForcedSelection?: SelectionRange) => {
      currentInputTextRef.current = text;
      setInputText(text);
      setFormattedText(formatText(text));
      if (nextForcedSelection) {
        snapSelection(nextForcedSelection);
      }
    },
    [formatText, snapSelection],
  );

  const handleTextChange = useCallback(
    (nextText: string, fromAtBtn?: boolean) => {
      if (!fromAtBtn && nextText === currentInputTextRef.current) {
        return;
      }
      const prevText = currentInputTextRef.current;
      const selection = { ...selectionRef.current };
      if (fromAtBtn) {
        selection.start += 1;
        selection.end += 1;
      }

      let text = nextText;
      let nextForcedSelection: SelectionRange | undefined;
      if (text.length < prevText.length) {
        const result = applyDeletion({
          initialText: text,
          prevText,
          selection,
          mentionsMap: mentionsMapRef.current,
        });
        text = result.text;
        mentionsMapRef.current = result.nextMap;
        nextForcedSelection = result.nextForcedSelection;
      } else {
        mentionsMapRef.current = applyInsertion({
          text,
          prevText,
          selection,
          mentionsMap: mentionsMapRef.current,
        });
      }

      commitTextUpdate(text, nextForcedSelection);
      checkForMention({
        inputText: text,
        selection,
        prevText,
        mentionsMap: mentionsMapRef.current,
      });
      sendMessageToFooter(text);
    },
    [
      checkForMention,
      commitTextUpdate,
      selectionRef,
      sendMessageToFooter,
    ],
  );

  const handleSuggestionTap = (user: MentionUser) => {
    const { text, nextMap, nextSelection } = buildMentionsTextUpdate({
      user,
      inputText: currentInputTextRef.current,
      menIndex: trackingRef.current.menIndex,
      mentionsMap: mentionsMapRef.current,
      displayKey,
    });
    mentionsMapRef.current = nextMap;
    commitTextUpdate(text, nextSelection);
    stopTracking();
    sendMessageToFooter(text);
  };

  const handleSelectionChange = (
    event: NativeSyntheticEvent<TextInputSelectionChangeEventData>,
  ) => {
    processSelectionChange(event, mentionsMapRef.current);
  };

  const handleContentSizeChange = (evt: {
    nativeEvent: { contentSize: { height: number; width: number } };
  }) => {
    if (evt) {
      setEditorHeight(
        calculateEditorHeight(evt.nativeEvent.contentSize.height, Platform.OS),
      );
    }
  };

  // Clear editor state when clearInput prop is enabled.
  useEffect(() => {
    if (clearInput && currentInputTextRef.current !== '') {
      currentInputTextRef.current = '';
      mentionsMapRef.current.clear();
      setInputText('');
      setFormattedText('');
    }
  }, [clearInput]);

  // Hydrate initialValue on mount or when transitioning from empty text (unless clearing).
  useEffect(() => {
    if (currentInputTextRef.current === '' && initialValue && !clearInput) {
      const result = getMentionsWithInputText(
        initialValue,
        extractionKey,
        displayKey,
      );
      if (!result) {
        return;
      }
      mentionsMapRef.current = result.map;
      currentInputTextRef.current = result.newValue;
      setInputText(result.newValue);
      setFormattedText(formatText(result.newValue));

      if (hydrationTimerRef.current !== null) {
        clearTimeout(hydrationTimerRef.current);
      }
      hydrationTimerRef.current = setTimeout(() => {
        sendMessageToFooter(result.newValue);
        hydrationTimerRef.current = null;
      });
    }
  }, [clearInput, displayKey, extractionKey, formatText, initialValue, sendMessageToFooter]);

  useEffect(() => {
    return () => {
      if (hydrationTimerRef.current !== null) {
        clearTimeout(hydrationTimerRef.current);
      }
    };
  }, []);

  // Programmatically append '@' and start tracking when showMentions flips true.
  useEffect(() => {
    const wasShown = prevShowMentionsRef.current;
    prevShowMentionsRef.current = Boolean(showMentions);
    if (showMentions && !wasShown) {
      const nextText = `${currentInputTextRef.current}${DEFAULT_TRIGGER}`;
      handleTextChange(nextText, true);
    }
  }, [handleTextChange, showMentions]);

  if (!showEditor) {
    return null;
  }

  const unmentionedList = filterUnmentionedUsers({
    list,
    mentionsMap: mentionsMapRef.current,
    extractionKey,
    excludeExistingMentions,
  });

  const mentionListProps: MentionListRenderProps = {
    list: unmentionedList,
    keyword,
    isTrackingStarted,
    onSuggestionTap: handleSuggestionTap,
    editorStyles,
  };

  const renderSuggestions = () =>
    renderMentionList ? (
      renderMentionList(mentionListProps)
    ) : (
      <MentionList
        displayKey={displayKey}
        secondaryKey={secondaryKey}
        hideAvatar={hideAvatar}
        loading={loading}
        list={mentionListProps.list}
        keyword={keyword}
        isTrackingStarted={isTrackingStarted}
        onSuggestionTap={handleSuggestionTap}
        editorStyles={editorStyles}
      />
    );

  return (
    <View style={editorStyles.mainContainer as StyleProp<ViewStyle>}>
      {shouldShowMentionsBelow ? null : renderSuggestions()}
      <View style={[styles.container, editorStyles.mainContainer]}>
        <ScrollView
          ref={scrollRef}
          onContentSizeChange={() => {
            scrollRef.current?.scrollToEnd({ animated: true });
          }}
          style={[editorStyles.editorContainer]}>
          <View style={[{ height: editorHeight }]}>
            <View
              style={[
                styles.formmatedTextWrapper,
                editorStyles.inputMaskTextWrapper,
              ]}>
              {formattedText !== '' ? (
                <Text style={[styles.formmatedText, editorStyles.inputMaskText]}>
                  {formattedText}
                </Text>
              ) : null}
            </View>
            <TextInput
              ref={onRef}
              style={[
                styles.input,
                editorStyles.input,
                Platform.OS === 'android' ? styles.androidInputMask : null,
              ]}
              multiline
              autoFocus={autoFocus}
              numberOfLines={100}
              value={inputText}
              selection={forcedSelection}
              onBlur={toggleEditor}
              onChangeText={handleTextChange}
              selectionColor="#000"
              onSelectionChange={handleSelectionChange}
              placeholder={placeholder}
              onContentSizeChange={handleContentSizeChange}
              scrollEnabled={false}
            />
          </View>
        </ScrollView>
      </View>
      {shouldShowMentionsBelow ? renderSuggestions() : null}
    </View>
  );
};

export default Editor;
