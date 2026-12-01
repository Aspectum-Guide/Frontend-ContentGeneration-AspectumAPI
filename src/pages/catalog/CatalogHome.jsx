import Layout from '../../components/Layout';
import { CatalogHubPage } from '../../features/catalog/shared/CatalogHub';
import { CATALOG_SECTIONS } from '../../features/catalog/shared/catalogSections';
import { filterCatalogSections } from '../../mode/appMode';
import { useAppMode } from '../../mode/AppModeContext';
import { isRuContour } from '../../config/runtime';

export default function CatalogHome() {
  const mode = useAppMode();
  const sections = isRuContour()
    ? CATALOG_SECTIONS.map((section) => ({ ...section, items: section.items.filter((item) => item.to !== '/catalog/apple-codes') }))
    : CATALOG_SECTIONS;
  return (
    <Layout>
      <CatalogHubPage
        title="Каталог API-справочников"
        subtitle="Внешняя админ-панель: сущности сгруппированы по backend API-доменам."
        sections={filterCatalogSections(sections, mode)}
      />
    </Layout>
  );
}
