import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LANGS, setLang, t, useLang } from './i18n';

export default function LanguageSwitcher() {
  const lang = useLang();
  return <View style={s.group} accessibilityRole="radiogroup" accessibilityLabel={t('lang.choose')}>
    {LANGS.map(item => <TouchableOpacity key={item.code} accessibilityRole="radio" accessibilityLabel={item.label} accessibilityState={{ selected: lang === item.code }}
      onPress={() => setLang(item.code)} style={[s.item, lang === item.code && s.active]} hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}>
      <Text style={[s.text, lang === item.code && s.activeText]}>{item.short}</Text>
    </TouchableOpacity>)}
  </View>;
}

const s = StyleSheet.create({
  group: { flexDirection: 'row', gap: 2, padding: 3, backgroundColor: '#151a25', borderWidth: 1, borderColor: '#303849', borderRadius: 10, alignSelf: 'center' },
  item: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7 },
  active: { backgroundColor: '#5b8cff' },
  text: { color: '#a5aec1', fontSize: 12, fontWeight: '700' },
  activeText: { color: '#fff' },
});
