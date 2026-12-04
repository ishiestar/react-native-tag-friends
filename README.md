# react-native-mention-editor

Based on the code in https://github.com/mrazadar/react-native-mentions-editor.

#### Improvements:

- Removed backward typing bug
- Fixed cursor not showing on Android
- Can edit existing text with @ mentions
- Can customize user objects as needed
- Can show custom secondary text in mention items
- Can change the key with which to extract display name of user (**@Full Name** instead of **@username**, for instance)
- Can show mention list above or below editor as needed

## Getting started

`$ npm install react-native-mention-editor --save`

## Usage

```javascript
import Editor from 'react-native-mention-editor';

<Editor
  list={this.state.userList} //send the list of user objects
  editorStyles={{
    mainContainer: style.textInputStyle,
    editorContainer: { maxHeight: 100 }, //use this style to limit the height of the editor
    inputMaskText: { fontFamily: font.regular }, //important to make sure input and
    input: { fontFamily: font.regular }, //inputMaskText styles match exactly
    mentionsListWrapper: { backgroundColor: "white" } //having this style is important if you have text which can overlap with the mentions list (e.g. when showMentionsBelow is true)
  }}
  displayKey="name" //specify which key in the user object to display
  extractionKey="username" //specify which key is to be treated as the unique ID of user objects
  secondaryKey="speciality" //specify what to show in the second line. Omit this prop if you don't need a second line
  showEditor
  onHideMentions={() => this.setState({ showMentions: false })}
  clearInput={this.state.clearInput}
  placeholder={strings.common.say_something}
  onChange={({ text, displayText }) => {
    this.setState({ text, displayText });
  }}
/>;
```

Whatever `displayKey` and `extractionKey` are specified, those strings are mandatory keys on every user object in the `list` prop. For example, with `displayKey="name"` and `extractionKey="username"`, every user object must be of the form `{"name": "Full Name", "username": "some_one", ...any other keys}`. The `extractionKey` field is used to uniquely identify users — values must be unique across the list, as the editor uses them to track which users have already been mentioned and to exclude them from the suggestions list.

The onChange() method will always receive two params:

- `text` in the form `Hey @[username](id:1) this is good work`
- `displayText` in the form `Hey @Full Name this is good work` (if you have specified `displayKey` to be "name").

To format the text according to your api's needs, you can use `EU.findMentions` (or import `findMentions` directly for better tree-shaking):

```javascript
import { EU } from 'react-native-mention-editor';
// Or import named utilities directly:
// import { findMentions, displayTextWithMentions, specialTagsEnum } from 'react-native-mention-editor';

export const formatMentionTextToApiFormat = (inputText, extractionKey, displayKey) => {
  const retLines = inputText.split('\n');
  const formattedText = [];
  retLines.forEach((retLine, rowIndex) => {
    // EU.findMentions requires the same extractionKey and displayKey
    // you passed to the Editor component (e.g. 'username' and 'name').
    const mentions = EU.findMentions(retLine, extractionKey, displayKey);
    if (mentions.length) {
      let lastIndex = 0;
      mentions.forEach((men, index) => {
        const initialStr = retLine.substring(lastIndex, men.start);
        lastIndex = men.end + 1;
        formattedText.push(initialStr);
        // men[extractionKey] holds the unique ID; men[displayKey] holds the display name.
        const formattedMention = `@{{${men[extractionKey]}||${men[displayKey]}}}`;
        formattedText.push(formattedMention);
        if (mentions.length - 1 === index) {
          const lastStr = retLine.substring(lastIndex); // remaining string
          formattedText.push(lastStr);
        }
      });
    } else {
      formattedText.push(retLine);
    }
  });
  return formattedText.join('');
};
```

**Other Properties:**

**`list: array`** The list of user objects to show as mention suggestions. Every object must include the field named by `extractionKey` (unique identifier) and `displayKey` (display name). By default all users are always shown, allowing the same user to be mentioned multiple times. Set `excludeExistingMentions` to automatically hide already-mentioned users.

**`displayKey: string`** Key on each user object used as the display name in suggestions and `@mention` text. Defaults to `'username'`.

**`extractionKey: string`** Key on each user object used as the unique identifier when serializing mentions and excluding already-mentioned users. Defaults to `'id'`.

**`initialValue: string`** Use this to initialize TextInput with the initial value. Usage: `initialValue="Hey @[username](id:1) this is good work"`

**`clearInput: bool`** When true input will be cleared automatically.

**`onChange: function`** This function will be called on input change event.

**`showEditor: bool`** Programmatically show/hide editor by using this property.

**`toggleEditor: function`** Use this to handle blur event on input.

**`showMentions: bool`** Use this property to programmatically trigger the mentionsList — this will add an @ character to the current value.

**`shouldShowMentionsBelow: bool`** When true, the list of mentions will be shown below the editor instead of above.

**`onHideMentions: function`** This callback will be called when the user stops tracking a mention.

**`placeholder: string`** Placeholder for empty input. Defaults to `'Type something...'`.

**`loading: bool`** When true, shows a loading indicator in the mentions list while your data is being fetched.

**`autoFocus: bool`** When true, the editor will auto-focus on mount.

**`renderMentionList: function`** Provide a custom render function for the mentions list. Receives `{ list, keyword, isTrackingStarted, onSuggestionTap, editorStyles }`. When `excludeExistingMentions` is enabled, the `list` passed to this function already has already-mentioned users removed.

**`excludeExistingMentions: bool`** When true, users who are already mentioned in the current text are hidden from the suggestions list. Defaults to `false`, allowing the same user to be mentioned multiple times.

**`hideAvatar: bool`** When true, hides the avatar space on the left side of each suggestion item. Defaults to `false`; when `false` and an item has no `avatar`, a fallback initial badge is shown.

**`editorStyles: object`** Overriding styles for the editor's internal nodes:

```javascript
editorStyles: {
    mainContainer: {},
    editorContainer: {},
    inputMaskTextWrapper: {},
    inputMaskText: {},
    input: {},
    mentionsListWrapper: {},
    mentionListItemWrapper: {},
    mentionListItemTextWrapper: {},
    mentionListItemTitle: {},
    mentionListItemUsername: {},
}
```

## TypeScript

The package is written in TypeScript and ships types with no extra setup needed. Key types you can import:

```typescript
import Editor, {
  EditorProps,
  MentionListRenderProps,
} from 'react-native-mention-editor';

import {
  EU,
  findMentions,
  displayTextWithMentions,
  specialTagsEnum,
  SpecialTag,
  MentionUser,
  EditorStyles,
} from 'react-native-mention-editor';
```

`MentionUser` is the shape each object in `list` must satisfy:

```typescript
interface MentionUser {
  id: string;
  username: string;
  avatar?: string;
  [key: string]: string | undefined; // any additional keys
}
```

## Changelog

### v2.0.0

**Bug fixes**
- Typing `@` after a newline now correctly opens the mentions list.
- Backspacing characters while tracking a mention no longer closes the list prematurely — the list stays open until the `@` itself is deleted or a space/newline is typed.
- The loading indicator in the mentions list now only shows when `loading={true}`. Previously it appeared whenever the filtered list was empty.
- `EU.updateRemainingMentionsIndexes` now preserves mention order when earlier mentions shift.
- `EU.displayTextWithMentions` no longer appends an extra trailing newline after the final line.

**Other changes**
- Converted to TypeScript. All props are now statically typed; runtime PropTypes validation has been removed in favour of compile-time checking.
- Already-mentioned users can now be excluded from the suggestions list by passing `excludeExistingMentions={true}`. By default all users are always shown (allowing the same user to be mentioned multiple times).
- Avatars can now be hidden by passing `hideAvatar={true}`. By default all users with no avatar will show a fallback initials badge. 
- Exported standalone utility functions (`findMentions`, `displayTextWithMentions`, `getMentionsWithInputText`, `updateRemainingMentionsIndexes`, `getSelectedMentionKeys`, `findMentionKeyInMap`, `addMenInSelection`, `moveCursorToMentionBoundry`, `isKeysAreSame`, `getLastKeyInMap`, `whenTrue`) and `specialTagsEnum` (plus `SpecialTag` type) directly from the package root; `EU` remains exported for backwards compatibility.
- Removed unused helpers from `EU` (`getLastItemInMap`, `getLastValueInMap`, `sum`, `isEmpty`, `between`, and `diff`).
- Fixed the `EU.findMentions` usage snippet to match its `(val, extractionKey, displayKey)` signature (required since `v1.0.5`).
- Removed the `lodash` usage and `@types/lodash` devDependency.

