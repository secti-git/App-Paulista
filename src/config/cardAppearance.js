const categoryTones = {
  'Cidadão': 'green',
  'Empresas': 'amber',
  'Saúde': 'green',
  'Meio Ambiente': 'green',
  'Assistência Social': 'rose',
  'Cultura e Lazer': 'violet',
  'Educação': 'violet',
  'Emprego e Qualificação': 'amber',
  'Finanças e Tributos': 'amber',
  'Serviços Empresariais': 'amber',
};

export function getCardTone(category) {
  return categoryTones[category] ?? 'blue';
}
