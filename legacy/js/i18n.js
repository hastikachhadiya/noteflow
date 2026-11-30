/**
 * i18n.js — tiny translation layer.
 * English ships today; adding a language means adding one dictionary
 * below and enabling it in LANGUAGES. UI strings come from `t()` or
 * `data-i18n` attributes applied by applyI18n().
 */
import { prefs } from './storage.js';

const dictionaries = {
  en: {
    /* Nav / sidebar */
    'nav.notes': 'Notes',
    'nav.dashboard': 'Dashboard',
    'nav.planner': 'Daily Planner',
    'nav.kanban': 'Kanban',
    'nav.calendar': 'Calendar',
    'nav.assistant': 'AI Assistant',
    'nav.archive': 'Archive',
    'nav.trash': 'Trash',
    'nav.profile': 'Profile',
    'nav.settings': 'Settings',
    'nav.menu': 'Open menu',
    'nav.theme': 'Toggle theme',
    'nav.login': 'Log in',
    'nav.signup': 'Sign up',
    'nav.account': 'Account · UI preview',
    'footer.text': 'Notes are stored locally in your browser. Accounts and AI use your own server.',

    /* Index */
    'index.title': 'Notes',
    'index.subtitle': 'Everything you have captured, in one place.',
    'index.new': 'New note',
    'index.search': 'Search notes…',
    'index.allCategories': 'All categories',
    'index.allColours': 'All colours',
    'index.allTags': 'All tags',
    'index.allPins': 'Pinned & not',
    'index.pinOnly': 'Pinned only',
    'index.unpinOnly': 'Not pinned',
    'index.sortUpdatedDesc': 'Last updated (newest)',
    'index.sortUpdatedAsc': 'Last updated (oldest)',
    'index.sortCreatedDesc': 'Date created (newest)',
    'index.sortTitleAsc': 'Title A–Z',
    'index.sortTitleDesc': 'Title Z–A',
    'index.emptyTitle': 'No notes found',
    'index.emptyMsg': 'Try changing the search or filters — or create your first note.',

    /* Notes */
    'note.untitled': 'Untitled note',
    'note.due': 'Due',

    /* Note view */
    'view.title': 'Note',
    'view.updated': 'Last updated',

    /* Actions */
    'action.pin': 'Pin note',
    'action.unpin': 'Unpin note',
    'action.edit': 'Edit note',
    'action.archive': 'Archive',
    'action.unarchive': 'Unarchive',
    'action.trash': 'Move to trash',
    'action.restore': 'Restore',
    'action.purge': 'Delete forever',
    'action.save': 'Save',
    'action.cancel': 'Cancel',
    'action.confirm': 'Confirm',
    'action.add': 'Add',
    'action.delete': 'Delete',
    'action.back': 'Back',
    'action.close': 'Close',

    /* Confirm dialogs */
    'confirm.trashTitle': 'Move to trash?',
    'confirm.trashMsg': 'The note will be moved to Trash. You can restore it later.',
    'confirm.purgeTitle': 'Delete forever?',
    'confirm.purgeMsg': 'This permanently deletes the note. This cannot be undone.',
    'confirm.emptyTitle': 'Empty trash?',
    'confirm.emptyMsg': 'All notes in the trash will be permanently deleted.',
    'confirm.clearTitle': 'Clear all data?',
    'confirm.clearMsg': 'Every note, preference and setting will be removed. This cannot be undone.',

    /* Toasts */
    'toast.saved': 'Note saved',
    'toast.trashed': 'Moved to trash',
    'toast.restored': 'Note restored',
    'toast.archived': 'Note archived',
    'toast.unarchived': 'Note unarchived',
    'toast.deleted': 'Deleted forever',
    'toast.pinned': 'Pinned',
    'toast.unpinned': 'Unpinned',
    'toast.exported': 'Export downloaded',
    'toast.imported': 'Imported {count} notes',
    'toast.importFailed': 'Invalid file — expected a JSON array of notes.',
    'toast.importEmpty': 'No valid notes were found in that file.',
    'toast.cleared': 'All data cleared',
    'toast.seeded': 'Sample notes restored',
    'toast.settingsSaved': 'Setting saved',

    /* Editor */
    'editor.newTitle': 'New note',
    'editor.editTitle': 'Edit note',
    'editor.titleLabel': 'Title',
    'editor.phTitle': 'Note title…',
    'editor.contentLabel': 'Content (Markdown)',
    'editor.phContent': 'Write your note in Markdown…',
    'editor.preview': 'Preview',
    'editor.categoryLabel': 'Category',
    'editor.colourLabel': 'Colour',
    'editor.dueLabel': 'Due date',
    'editor.tagsLabel': 'Tags',
    'editor.phTag': 'Add a tag…',
    'editor.tagsHint': 'Up to 5 tags, 2–20 characters each. Press Enter or Add.',
    'editor.counter': '{count} / {max}',
    'editor.delete': 'Delete',
    'editor.notFound': 'Note not found — redirecting…',

    /* Validation messages */
    'v.required': 'This field is required.',
    'v.titleLen': 'Title must be 3–100 characters.',
    'v.contentMax': 'Content cannot exceed 5000 characters.',
    'v.category': 'Choose a valid category.',
    'v.tagCount': 'Maximum 5 tags.',
    'v.tagLen': 'Each tag must be 2–20 characters.',
    'v.tagDup': 'Tags must be unique.',
    'v.duePast': 'Due date cannot be in the past.',

    /* Archive */
    'archive.title': 'Archive',
    'archive.subtitle': 'Notes you archived — out of the way, never lost.',
    'archive.emptyTitle': 'Archive is empty',
    'archive.emptyMsg': 'Archive a note from its card menu to tuck it away here.',

    /* Trash */
    'trash.title': 'Trash',
    'trash.subtitle': 'Deleted notes are kept here until you remove them for good.',
    'trash.emptyBtn': 'Empty trash',
    'trash.emptyTitle': 'Trash is empty',
    'trash.emptyMsg': 'Deleted notes will appear here for safe keeping.',

    /* Profile */
    'profile.title': 'Profile',
    'profile.subtitle': 'A quick look at your notes and your data tools.',
    'profile.total': 'Active notes',
    'profile.pinned': 'Pinned',
    'profile.archived': 'Archived',
    'profile.trashed': 'In trash',
    'profile.dataTitle': 'Your data',
    'profile.dataHint': 'Export all notes to a JSON file, or import a previous backup.',
    'profile.export': 'Export JSON',
    'profile.import': 'Import JSON',
    'profile.importTitle': 'Import notes',
    'profile.importMsg': 'How should the imported notes be added?',
    'profile.merge': 'Merge',
    'profile.replace': 'Replace all',
    'profile.dangerTitle': 'Danger zone',
    'profile.dangerHint': 'Irreversible actions — please be certain.',
    'profile.clear': 'Clear all data',
    'profile.samples': 'Restore sample notes',

    /* Settings */
    'settings.title': 'Settings',
    'settings.subtitle': 'Tune NoteFlow to your liking.',
    'settings.appearance': 'Appearance',
    'settings.dark': 'Dark',
    'settings.light': 'Light',
    'settings.themeHint': 'Saved instantly. The first visit follows your system preference.',
    'settings.language': 'Language',
    'settings.languageHint': 'More languages are coming soon.',
    'settings.comingSoon': 'coming soon',
    'settings.motion': 'Accessibility',
    'settings.motionLabel': 'Reduce motion',
    'settings.motionHint': 'Disables animations and transitions across the app.',
    'settings.about': 'About',
    'settings.aboutBody': 'NoteFlow is a local-first note app: notes and planner live in your browser via localStorage. Accounts, the REST API and AI run on your own server.',
    'settings.shortcuts': 'Keyboard shortcuts',
    'settings.shortcutSearch': 'Focus search',
    'settings.shortcutNew': 'New note',
    'settings.resetTitle': 'Reset app',
    'settings.resetHint': 'Removes every note and preference and reloads the app.',
    'settings.reset': 'Reset NoteFlow',

    /* Auth (UI preview only — no authentication is wired up) */
    'auth.loginTitle': 'Welcome back',
    'auth.loginSubtitle': 'Pick up where you left off. Your notes are right where you left them.',
    'auth.signupTitle': 'Create your account',
    'auth.signupSubtitle': 'One calm place for every note, plan and idea.',
    'auth.preview': 'UI preview — no account is created and nothing is sent to a server.',
    'auth.badge': 'Local-first · Private by design',
    'auth.name': 'Full name',
    'auth.namePh': 'Ada Lovelace',
    'auth.email': 'Email',
    'auth.emailPh': 'you@example.com',
    'auth.password': 'Password',
    'auth.passwordPh': 'Enter your password',
    'auth.newPasswordPh': 'Create a strong password',
    'auth.confirmPassword': 'Confirm password',
    'auth.confirmPh': 'Repeat your password',
    'auth.remember': 'Remember me',
    'auth.forgot': 'Forgot password?',
    'auth.login': 'Log in',
    'auth.loggingIn': 'Logging in…',
    'auth.signup': 'Create account',
    'auth.creating': 'Creating account…',
    'auth.noAccount': 'New to NoteFlow?',
    'auth.haveAccount': 'Already have an account?',
    'auth.createOne': 'Create an account',
    'auth.back': 'Back to notes',
    'auth.or': 'or',
    'auth.termsPrefix': 'I agree to the',
    'auth.terms': 'Terms',
    'auth.and': 'and',
    'auth.privacy': 'Privacy Policy',
    'auth.openApp': 'Open app',
    'auth.showPassword': 'Show password',
    'auth.hidePassword': 'Hide password',
    'auth.capsOn': 'Caps Lock is on',
    'auth.strength': 'Password strength',
    'auth.strength0': 'Start typing',
    'auth.strength1': 'Weak',
    'auth.strength2': 'Fair',
    'auth.strength3': 'Good',
    'auth.strength4': 'Strong',
    'auth.reqLen': 'At least 8 characters',
    'auth.reqUpper': 'One uppercase letter',
    'auth.reqLower': 'One lowercase letter',
    'auth.reqNumber': 'One number',
    'auth.reqSpecial': 'One symbol',
    'auth.v.nameRequired': 'Enter your name.',
    'auth.v.nameLen': 'Name must be 2–50 characters.',
    'auth.v.nameChars': 'Use letters and spaces only.',
    'auth.v.emailRequired': 'Enter your email address.',
    'auth.v.email': 'Enter a valid email address.',
    'auth.v.passwordRequired': 'Enter your password.',
    'auth.v.passwordWeak': 'Password must be at least 8 characters.',
    'auth.v.passwordRules': 'Use uppercase and lowercase letters, a number and a symbol.',
    'auth.v.confirmRequired': 'Confirm your password.',
    'auth.v.confirmMismatch': 'Passwords do not match.',
    'auth.v.terms': 'Please accept the terms to continue.',
    'auth.previewSubmit': 'Looks good — this is where the real request would go.',
    'auth.toastPreview': 'Preview only — authentication is not connected yet.',
    'auth.toastLegal': 'This link is a placeholder in the UI preview.',
    'auth.welcomeBack': 'Welcome back, {name}!',
    'auth.accountCreated': 'Account created — welcome, {name}!',
    'auth.loggedOut': 'You have been logged out.',
    'auth.badCredentials': 'Email or password is incorrect.',
    'auth.emailTaken': 'An account with this email already exists.',
    'auth.apiUnreachable': 'Cannot reach the API server. Start it with “npm run dev”.',
    'nav.logout': 'Log out',
    'auth.heroTitle': 'Every note, plan and idea — in one calm place.',
    'auth.heroBody': 'A local-first workspace that keeps your notes in your browser, with a planner, kanban, calendar and an AI assistant when you want one.',
    'auth.featureNotes': 'Markdown notes with pinning, tags and versions',
    'auth.featurePlan': 'Daily planner, kanban and calendar in one flow',
    'auth.featureAi': 'AI summaries and action items, online or offline',
    'auth.noteTitle': 'Ideas for the weekend',
    'auth.noteBody': 'Long walk, that bookshop, and a quiet hour with the planner.',
    'auth.noteTag': '#ideas',
    'auth.noteTag2': '#weekend',
    'auth.noteMeta': 'Personal · Today',
    'auth.footNote': 'Your notes stay in your browser. No account required to use the app.',

    /* 404 */
    'nf404.code': '404',
    'nf404.title': 'Page not found',
    'nf404.msg': 'The page you are looking for does not exist or was moved.',
    'nf404.cta': 'Back to Notes',
  },
};

let current = prefs.getLang();

/** Translate a key, with optional {placeholder} interpolation. */
export function t(key, vars = {}) {
  const template = dictionaries[current]?.[key] ?? dictionaries.en[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ''));
}

export function getLang() { return current; }

export function setLang(code) {
  current = dictionaries[code] ? code : 'en';
  prefs.setLang(current);
  applyI18n();
}

/** Available languages (disabled entries render in the settings picker). */
export const LANGUAGES = [
  { code: 'en', label: 'English', disabled: false },
  { code: 'es', label: 'Español', disabled: true }, // structure ready — add a dictionary to enable
];

/** Apply translations to every [data-i18n] element under `root`. */
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = t(n.dataset.i18n); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((n) => { n.placeholder = t(n.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-aria]').forEach((n) => { n.setAttribute('aria-label', t(n.dataset.i18nAria)); });
}
