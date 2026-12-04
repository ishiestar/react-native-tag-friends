import { StyleSheet } from "react-native";

export const mentionListStyles = StyleSheet.create({
    container: {
        maxHeight: 300,
    },
    suggestionsPanelStyle: {},
    loaderContainer: {},
    mentionsListContainer: {
    },
});

export const mentionItemStyles = StyleSheet.create({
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
        flex: 1,
        alignSelf: 'center',
        marginLeft: 12,
        marginBottom: 4,
    },
    textNoAvatar: {
        marginLeft: 0,
        paddingVertical: 8,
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
        color: 'rgba(0, 0, 0, 0.6)',
        fontWeight: '500',
    },
    avatarPlaceholder: {
        backgroundColor: 'rgba(0, 0, 0, 0.08)',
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