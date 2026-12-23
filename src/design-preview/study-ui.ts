/** Interface text of the design preview, in English and Ukrainian. */
const en = {
  studyMode: 'Site look',
  atlas: 'Cloud Atlas',
  isles: 'Kube Isles',
  notSaved: 'Your choice was not saved, so the look has not changed.',
  menu: 'Menu',
  mainNav: 'Main sections',
  settings: 'Settings',
  otherLanguage: 'Українська',
  closeSidebar: 'Close the page list',
  overview: 'Overview',
};

const uk: Record<keyof typeof en, string> = {
  studyMode: 'Вигляд сайту',
  atlas: 'Cloud Atlas',
  isles: 'Kube Isles',
  notSaved: 'Ваш вибір не збережено, тому вигляд сайту не змінився.',
  menu: 'Меню',
  mainNav: 'Основні розділи',
  settings: 'Налаштування',
  otherLanguage: 'English',
  closeSidebar: 'Закрити список сторінок',
  overview: 'Огляд',
};

export const studyUi = { en, uk };

/** The text for the page at `pathname`. */
export const studyUiFor = (pathname: string) => (/^\/uk(\/|$)/.test(pathname) ? uk : en);
