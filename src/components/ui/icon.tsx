import { SymbolView } from 'expo-symbols';
import type { ComponentProps } from 'react';

import { C } from '@/theme/colors';

/** One name → SF Symbol on iOS, Material Symbol on Android and web. */
const ICONS = {
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  khata: { ios: 'book.closed.fill', android: 'menu_book', web: 'menu_book' },
  bill: { ios: 'mic.fill', android: 'mic', web: 'mic' },
  stock: { ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' },
  more: { ios: 'ellipsis.circle.fill', android: 'more_horiz', web: 'more_horiz' },
  mic: { ios: 'mic.fill', android: 'mic', web: 'mic' },
  scan: { ios: 'barcode.viewfinder', android: 'barcode_scanner', web: 'barcode_scanner' },
  parchi: { ios: 'doc.text.viewfinder', android: 'document_scanner', web: 'document_scanner' },
  rupee: { ios: 'indianrupeesign.circle.fill', android: 'currency_rupee', web: 'currency_rupee' },
  whatsapp: { ios: 'message.fill', android: 'chat', web: 'chat' },
  sparkles: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  clock: { ios: 'clock.fill', android: 'schedule', web: 'schedule' },
  trendUp: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up', web: 'trending_up' },
  snow: { ios: 'snowflake', android: 'ac_unit', web: 'ac_unit' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  person: { ios: 'person.crop.circle.fill', android: 'account_circle', web: 'account_circle' },
  store: { ios: 'storefront.fill', android: 'storefront', web: 'storefront' },
  cloud: { ios: 'icloud.fill', android: 'cloud', web: 'cloud' },
  language: { ios: 'character.bubble.fill', android: 'translate', web: 'translate' },
  trash: { ios: 'trash.fill', android: 'delete', web: 'delete' },
  download: { ios: 'square.and.arrow.down.fill', android: 'download', web: 'download' },
  check: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  upi: { ios: 'qrcode', android: 'qr_code_2', web: 'qr_code_2' },
  cash: { ios: 'banknote.fill', android: 'payments', web: 'payments' },
  receipt: { ios: 'receipt.fill', android: 'receipt_long', web: 'receipt_long' },
  bell: { ios: 'bell.badge.fill', android: 'notifications_active', web: 'notifications_active' },
  lock: { ios: 'lock.fill', android: 'lock', web: 'lock' },
  info: { ios: 'info.circle.fill', android: 'info', web: 'info' },
  flash: { ios: 'flashlight.on.fill', android: 'flashlight_on', web: 'flashlight_on' },
  print: { ios: 'printer.fill', android: 'print', web: 'print' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  pdf: { ios: 'doc.richtext.fill', android: 'picture_as_pdf', web: 'picture_as_pdf' },
  stop: { ios: 'stop.fill', android: 'stop', web: 'stop' },
  image: { ios: 'photo.on.rectangle', android: 'image', web: 'image' },
  camera: { ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' },
  menu: { ios: 'line.3.horizontal', android: 'menu', web: 'menu' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  settings: { ios: 'gearshape.fill', android: 'settings', web: 'settings' },
  link: { ios: 'arrow.up.right.square.fill', android: 'open_in_new', web: 'open_in_new' },
  shield: { ios: 'lock.shield.fill', android: 'shield', web: 'shield' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  chart: { ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' },
} as const;

export type IconName = keyof typeof ICONS;

type Props = { name: IconName; size?: number; color?: string } & Omit<
  ComponentProps<typeof SymbolView>,
  'name' | 'size' | 'tintColor'
>;

export function Icon({ name, size = 22, color = C.ink, ...rest }: Props) {
  // SymbolView's typed names are a huge union; our map is checked by eye against SF/Material catalogs.
  const symbol = ICONS[name] as unknown as ComponentProps<typeof SymbolView>['name'];
  return <SymbolView name={symbol} size={size} tintColor={color} {...rest} />;
}

export const ICON_NAMES = ICONS;
