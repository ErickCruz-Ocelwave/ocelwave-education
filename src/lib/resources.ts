export type Category = {
  id: string;
  slug: string;
  name_es: string;
  name_en: string;
  description_es: string;
  description_en: string;
  sort_order: number;
};

export type Resource = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  category_id: string;
  subcategory_id: string | null;
  author_name: string | null;
  language: string;
  level: 'beginner' | 'intermediate' | 'advanced' | 'all';
  format: 'pdf' | 'epub' | 'web' | 'other';
  page_count: number | null;
  resource_type: 'guide' | 'manual' | 'ebook' | 'documentation' | 'external';
  source_type: 'original' | 'official_link' | 'licensed' | 'external_resource';
  source_url: string | null;
  license_name: string | null;
  full_file_path: string | null;
  preview_file_path: string | null;
  cover_path: string | null;
  status: 'draft' | 'published' | 'archived';
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export const resourceSelect = 'id,title,slug,summary,description,category_id,subcategory_id,author_name,language,level,format,page_count,resource_type,source_type,source_url,license_name,full_file_path,preview_file_path,cover_path,status,published_at,created_at,updated_at';

export function localizeCategory(category: Category, language: string) {
  return language.startsWith('en') ? category.name_en : category.name_es;
}

export function localizeCategoryDescription(category: Category, language: string) {
  return language.startsWith('en') ? category.description_en : category.description_es;
}
