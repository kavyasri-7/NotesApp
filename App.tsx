import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  FlatList,
  Modal,
  Alert,
  StatusBar,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated,
  Share,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Types
interface Note {
  id: string;
  title: string;
  content: string;
  category: string;
  color: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

const STORAGE_KEY = '@notes_app_data';

// Palette
const THEME = {
  background: '#121214',
  surface: '#1C1C1E',
  surfaceDark: '#0E0E10',
  cardBg: '#1E1E22',
  primary: '#6366F1', // Indigo
  primaryLight: '#818CF8',
  text: '#FFFFFF',
  textSecondary: '#A1A1AA',
  textMuted: '#52525B',
  border: '#27272A',
  danger: '#EF4444',
  success: '#10B981',
  warning: '#F59E0B',
};

const NOTE_COLORS = [
  '#FFD60A', // Amber/Yellow
  '#FF3B30', // Red
  '#30D158', // Green
  '#0A84FF', // Blue
  '#BF5AF2', // Purple
  '#FF9F0A', // Orange
  '#1E1E22', // Standard Dark Gray
];

const CATEGORIES = ['All', 'Personal', 'Work', 'Ideas', 'Important', 'Others'];

export default function App() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  
  // Editor Modal States
  const [modalVisible, setModalVisible] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCategory, setNoteCategory] = useState('Personal');
  const [noteColor, setNoteColor] = useState('#1E1E22');
  const [notePinned, setNotePinned] = useState(false);

  // Fade-in animation for empty screen or card actions
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Load Notes
  useEffect(() => {
    loadNotes();
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 500,
      useNativeDriver: true,
    }).start();
  }, []);

  const loadNotes = async () => {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Note[];
        // Sort: Pinned first, then by updatedAt desc
        const sorted = sortNotes(parsed);
        setNotes(sorted);
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to load notes.');
    }
  };

  const sortNotes = (list: Note[]): Note[] => {
    return [...list].sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return b.updatedAt - a.updatedAt;
    });
  };

  const saveNotesToStorage = async (updatedList: Note[]) => {
    try {
      const sorted = sortNotes(updatedList);
      setNotes(sorted);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
    } catch (e) {
      Alert.alert('Error', 'Failed to persist notes.');
    }
  };

  // Open modal for a new note
  const handleAddNote = () => {
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteContent('');
    setNoteCategory('Personal');
    setNoteColor('#1E1E22');
    setNotePinned(false);
    setModalVisible(true);
  };

  // Open modal for editing an existing note
  const handleEditNote = (note: Note) => {
    setEditingNoteId(note.id);
    setNoteTitle(note.title);
    setNoteContent(note.content);
    setNoteCategory(note.category);
    setNoteColor(note.color);
    setNotePinned(note.pinned);
    setModalVisible(true);
  };

  // Save/Update logic
  const handleSaveNote = () => {
    if (!noteTitle.trim() && !noteContent.trim()) {
      Alert.alert('Empty Note', 'Please enter a title or some content.');
      return;
    }

    const timestamp = Date.now();

    if (editingNoteId) {
      // Edit
      const updated = notes.map((item) => {
        if (item.id === editingNoteId) {
          return {
            ...item,
            title: noteTitle.trim(),
            content: noteContent.trim(),
            category: noteCategory,
            color: noteColor,
            pinned: notePinned,
            updatedAt: timestamp,
          };
        }
        return item;
      });
      saveNotesToStorage(updated);
    } else {
      // Create New
      const newNote: Note = {
        id: Math.random().toString(36).substring(2, 9),
        title: noteTitle.trim(),
        content: noteContent.trim(),
        category: noteCategory,
        color: noteColor,
        pinned: notePinned,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      saveNotesToStorage([newNote, ...notes]);
    }
    setModalVisible(false);
  };

  // Delete note
  const handleDeleteNote = (noteId: string) => {
    Alert.alert(
      'Delete Note',
      'Are you sure you want to delete this note?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            const filtered = notes.filter((item) => item.id !== noteId);
            saveNotesToStorage(filtered);
            setModalVisible(false);
          },
        },
      ],
      { cancelable: true }
    );
  };

  // Pin Toggle
  const togglePinNote = (note: Note) => {
    const updated = notes.map((item) => {
      if (item.id === note.id) {
        return { ...item, pinned: !item.pinned, updatedAt: Date.now() };
      }
      return item;
    });
    saveNotesToStorage(updated);
  };

  // Share Note content
  const handleShareNote = async (note: Note) => {
    try {
      await Share.share({
        title: note.title || 'Note',
        message: `${note.title}\n\n${note.content}`,
      });
    } catch (e) {
      Alert.alert('Error', 'Failed to share note.');
    }
  };

  // Filtering Logic
  const filteredNotes = notes.filter((note) => {
    const matchesCategory =
      selectedCategory === 'All' || note.category === selectedCategory;
    const matchesSearch =
      note.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.content.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Render Note Card
  const renderNoteCard = ({ item }: { item: Note }) => {
    const formattedDate = new Date(item.updatedAt).toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    return (
      <TouchableOpacity
        style={[styles.noteCard, { borderColor: item.pinned ? THEME.primary : THEME.border }]}
        activeOpacity={0.8}
        onPress={() => handleEditNote(item)}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.categoryBadge, { backgroundColor: item.color === '#1E1E22' ? THEME.border : item.color + '25' }]}>
            <Text style={[styles.categoryBadgeText, { color: item.color === '#1E1E22' ? THEME.textSecondary : item.color }]}>
              {item.category}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity style={styles.actionBtn} onPress={() => togglePinNote(item)}>
              <Text style={styles.actionEmoji}>{item.pinned ? '📌' : '📍'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.actionBtn} onPress={() => handleShareNote(item)}>
              <Text style={styles.actionEmoji}>📤</Text>
            </TouchableOpacity>
          </View>
        </View>

        {item.title ? (
          <Text style={styles.noteTitle} numberOfLines={1}>
            {item.title}
          </Text>
        ) : null}

        <Text style={styles.noteSnippet} numberOfLines={3}>
          {item.content || 'No content'}
        </Text>

        <View style={styles.cardFooter}>
          <Text style={styles.noteDate}>{formattedDate}</Text>
          <View style={[styles.colorDot, { backgroundColor: item.color }]} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={THEME.background} />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerGreeting}>My Space</Text>
          <Text style={styles.headerSubtitle}>
            {notes.length} {notes.length === 1 ? 'note' : 'notes'} saved
          </Text>
        </View>
        <TouchableOpacity style={styles.addButton} onPress={handleAddNote}>
          <Text style={styles.addButtonText}>＋</Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search title, content..."
          placeholderTextColor={THEME.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
            <Text style={styles.clearSearchText}>✖️</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Categories Horizontal Scroller */}
      <View style={styles.categoriesOuter}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesScroll}
        >
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setSelectedCategory(cat)}
                style={[
                  styles.categoryPill,
                  isSelected && styles.categoryPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.categoryPillText,
                    isSelected && styles.categoryPillTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Notes List */}
      <Animated.View style={[styles.listContainer, { opacity: fadeAnim }]}>
        {filteredNotes.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>📝</Text>
            <Text style={styles.emptyTitle}>
              {searchQuery || selectedCategory !== 'All'
                ? 'No matching notes'
                : 'No notes here yet'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {searchQuery || selectedCategory !== 'All'
                ? 'Try editing your search query or filters.'
                : 'Tap the plus button to draft your first thoughts.'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredNotes}
            renderItem={renderNoteCard}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            numColumns={2}
            columnWrapperStyle={styles.columnWrapper}
            showsVerticalScrollIndicator={false}
          />
        )}
      </Animated.View>

      {/* Editor Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseText}>← Back</Text>
              </TouchableOpacity>
              <Text style={styles.modalHeaderTitle}>
                {editingNoteId ? 'Edit Note' : 'New Note'}
              </Text>
              <TouchableOpacity onPress={handleSaveNote} style={styles.modalSaveBtn}>
                <Text style={styles.modalSaveText}>Save</Text>
              </TouchableOpacity>
            </View>

            {/* Note Editor Body */}
            <ScrollView style={styles.editorBody} keyboardShouldPersistTaps="handled">
              {/* Category selector in modal */}
              <Text style={styles.modalSectionLabel}>Category</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.modalCategoriesScroll}
              >
                {CATEGORIES.slice(1).map((cat) => {
                  const isSelected = noteCategory === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      onPress={() => setNoteCategory(cat)}
                      style={[
                        styles.modalCategoryPill,
                        isSelected && styles.modalCategoryPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.modalCategoryPillText,
                          isSelected && styles.modalCategoryPillTextActive,
                        ]}
                      >
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Pin Note Switch */}
              <View style={styles.pinSwitchContainer}>
                <Text style={styles.modalSectionLabel}>Pin to top</Text>
                <TouchableOpacity
                  style={[styles.pinToggleBtn, notePinned && styles.pinToggleBtnActive]}
                  onPress={() => setNotePinned(!notePinned)}
                >
                  <Text style={styles.pinToggleText}>{notePinned ? '📌 Pinned' : '📍 Pin'}</Text>
                </TouchableOpacity>
              </View>

              {/* Note Colors Selection */}
              <Text style={styles.modalSectionLabel}>Note Tag Color</Text>
              <View style={styles.colorsRow}>
                {NOTE_COLORS.map((color) => {
                  const isSelected = noteColor === color;
                  return (
                    <TouchableOpacity
                      key={color}
                      onPress={() => setNoteColor(color)}
                      style={[
                        styles.colorSelectDot,
                        { backgroundColor: color },
                        isSelected && styles.colorSelectDotSelected,
                      ]}
                    />
                  );
                })}
              </View>

              {/* Inputs */}
              <TextInput
                style={styles.titleInput}
                placeholder="Title"
                placeholderTextColor={THEME.textMuted}
                value={noteTitle}
                onChangeText={setNoteTitle}
                maxLength={80}
              />

              <TextInput
                style={styles.contentInput}
                placeholder="Start typing your note here..."
                placeholderTextColor={THEME.textMuted}
                value={noteContent}
                onChangeText={setNoteContent}
                multiline
                textAlignVertical="top"
              />
            </ScrollView>

            {/* Modal Bottom Danger Zone (Delete) for editing notes */}
            {editingNoteId ? (
              <SafeAreaView style={styles.dangerZone}>
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDeleteNote(editingNoteId)}
                >
                  <Text style={styles.deleteBtnText}>🗑️ Delete Note</Text>
                </TouchableOpacity>
              </SafeAreaView>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 15,
    paddingBottom: 10,
  },
  headerGreeting: {
    fontSize: 28,
    fontWeight: 'bold',
    color: THEME.text,
    fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif-medium',
  },
  headerSubtitle: {
    fontSize: 14,
    color: THEME.textSecondary,
    marginTop: 2,
  },
  addButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: THEME.primary,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
    shadowColor: THEME.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  addButtonText: {
    color: THEME.text,
    fontSize: 22,
    fontWeight: 'bold',
    marginTop: -2,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.surface,
    borderRadius: 12,
    marginHorizontal: 20,
    paddingHorizontal: 12,
    height: 46,
    borderWidth: 1,
    borderColor: THEME.border,
    marginTop: 10,
    marginBottom: 15,
  },
  searchInput: {
    flex: 1,
    color: THEME.text,
    fontSize: 15,
    paddingVertical: 8,
  },
  clearSearchBtn: {
    padding: 4,
  },
  clearSearchText: {
    fontSize: 12,
  },
  categoriesOuter: {
    marginBottom: 10,
  },
  categoriesScroll: {
    paddingHorizontal: 15,
  },
  categoryPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: THEME.surface,
    marginHorizontal: 5,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  categoryPillActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  categoryPillText: {
    color: THEME.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  categoryPillTextActive: {
    color: THEME.text,
  },
  listContainer: {
    flex: 1,
    paddingHorizontal: 12,
  },
  listContent: {
    paddingBottom: 25,
  },
  columnWrapper: {
    justifyContent: 'space-between',
  },
  noteCard: {
    width: '48%',
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 15,
    marginBottom: 15,
    borderWidth: 1.5,
    minHeight: 150,
    justifyContent: 'space-between',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  headerActions: {
    flexDirection: 'row',
  },
  actionBtn: {
    paddingHorizontal: 3,
  },
  actionEmoji: {
    fontSize: 13,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: THEME.text,
    marginBottom: 6,
    fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif-bold',
  },
  noteSnippet: {
    fontSize: 13,
    color: THEME.textSecondary,
    lineHeight: 18,
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#27272A',
    paddingTop: 8,
  },
  noteDate: {
    fontSize: 10,
    color: THEME.textMuted,
  },
  colorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  emptyContainer: {
    flex: 0.8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 15,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: THEME.text,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: THEME.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: THEME.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    height: '92%',
    paddingBottom: Platform.OS === 'ios' ? 20 : 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
  },
  modalCloseBtn: {
    paddingVertical: 5,
  },
  modalCloseText: {
    color: THEME.textSecondary,
    fontSize: 16,
  },
  modalHeaderTitle: {
    color: THEME.text,
    fontSize: 18,
    fontWeight: '700',
  },
  modalSaveBtn: {
    backgroundColor: THEME.primary,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 12,
  },
  modalSaveText: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: '700',
  },
  editorBody: {
    flex: 1,
    padding: 20,
  },
  modalSectionLabel: {
    color: THEME.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 10,
    marginTop: 10,
    letterSpacing: 0.5,
  },
  modalCategoriesScroll: {
    paddingBottom: 10,
  },
  modalCategoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: THEME.surface,
    marginRight: 8,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  modalCategoryPillActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  modalCategoryPillText: {
    color: THEME.textSecondary,
    fontSize: 13,
  },
  modalCategoryPillTextActive: {
    color: THEME.text,
    fontWeight: '600',
  },
  pinSwitchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    marginBottom: 10,
  },
  pinToggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  pinToggleBtnActive: {
    backgroundColor: THEME.primary + '30',
    borderColor: THEME.primary,
  },
  pinToggleText: {
    color: THEME.text,
    fontSize: 13,
    fontWeight: '600',
  },
  colorsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    marginBottom: 15,
  },
  colorSelectDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  colorSelectDotSelected: {
    borderColor: THEME.text,
    borderWidth: 2,
    transform: [{ scale: 1.15 }],
  },
  titleInput: {
    color: THEME.text,
    fontSize: 22,
    fontWeight: 'bold',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: THEME.border,
    marginBottom: 15,
  },
  contentInput: {
    color: THEME.textSecondary,
    fontSize: 16,
    lineHeight: 24,
    paddingVertical: 10,
    minHeight: 250,
  },
  dangerZone: {
    borderTopWidth: 1,
    borderTopColor: THEME.border,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: THEME.surfaceDark,
  },
  deleteBtn: {
    backgroundColor: THEME.danger + '20',
    borderColor: THEME.danger,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    color: THEME.danger,
    fontSize: 15,
    fontWeight: '700',
  },
});
