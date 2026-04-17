export const COMMUNITIES = [
  { id: 'pm-ops', name: 'Product Management & Operations Community' },
  { id: 'coder', name: 'Coder Community' },
  { id: 'finance', name: 'Finance & Commerce Community' },
  { id: 'field-prod', name: 'Field & Production Community' },
  { id: 'seo-mkt', name: 'SEO & Marketing Community' },
  { id: 'uiux', name: 'UI/UX Designer Community' },
  { id: 'legal', name: 'Legal & Compliance Community' },
  { id: 'data', name: 'Data & Analytics Community' },
];

export const DOMAINS = COMMUNITIES.map(c => ({
  id: c.id,
  name: c.name.split(' Community')[0]
}));

export const SKILLS_SUGGESTIONS = [
  'React', 'Node.js', 'Python', 'TypeScript', 'SQL', 'Project Management',
  'Marketing Strategy', 'Financial Analysis', 'UI Design', 'UX Research',
  'Compliance', 'Data Science', 'SEO', 'Content Writing'
];
