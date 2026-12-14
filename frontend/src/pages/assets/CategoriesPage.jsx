import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Plus, Pencil, Archive, Layers3, RefreshCw, Search, ChevronDown,
  ChevronRight, FolderTree, Package, Boxes, Sparkles, FolderPlus,
  CircleHelp, X, Check, Tags
} from 'lucide-react';
import client from '../../api/client';
import { Card, Button, Input, Spinner } from '../../components/ui';

const EMPTY = { name: '', description: '', parentId: '' };

function categoryTree(items, parentId = null, depth = 0) {
  return items
    .filter((item) => (item.parentId || null) === parentId)
    .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0) || a.name.localeCompare(b.name))
    .flatMap((item) => [{ ...item, depth }, ...categoryTree(items, item.id, depth + 1)]);
}

function descendantsOf(items, parentId) {
  const direct = items.filter((item) => item.parentId === parentId);
  return direct.flatMap((item) => [item.id, ...descendantsOf(items, item.id)]);
}

function allDescendants(items, parentId, depth = 1) {
  return items
    .filter((item) => item.parentId === parentId)
    .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0) || a.name.localeCompare(b.name))
    .flatMap((item) => [{ ...item, depth }, ...allDescendants(items, item.id, depth + 1)]);
}

export default function CategoriesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [collapsed, setCollapsed] = useState({});
  const [showArchivedHint, setShowArchivedHint] = useState(false);

  const tree = useMemo(() => categoryTree(items), [items]);
  const parents = useMemo(() => items.filter((item) => !item.parentId), [items]);
  const subcategories = items.length - parents.length;

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await client.get('/categories');
      setItems(data.categories || []);
    } catch (e) {
      toast.error(e.response?.data?.error || 'Could not load categories');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const startEdit = (item) => {
    setEditing(item.id);
    setForm({ name: item.name, description: item.description || '', parentId: item.parentId || '' });
    setFormOpen(true);
  };

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setForm(EMPTY);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, parentId: form.parentId || null };
      if (editing) await client.patch(`/categories/${editing}`, payload);
      else await client.post('/categories', payload);
      toast.success(editing ? 'Category updated' : 'Category created');
      closeForm();
      await load();
    } catch (e) {
      toast.error(e.response?.data?.error || 'Could not save category');
    } finally {
      setSaving(false);
    }
  };

  const seed = async () => {
    if (!confirm('Add TraceHub’s recommended inventory category library? Existing categories will be preserved.')) return;
    setSeeding(true);
    try {
      const { data } = await client.post('/categories/seed-defaults');
      toast.success(data.message || 'Recommended categories added');
      await load();
    } catch (e) {
      toast.error(e.response?.data?.error || 'Could not add recommended categories');
    } finally {
      setSeeding(false);
    }
  };

  const archive = async (item) => {
    if (!confirm(`Deactivate “${item.name}”? Existing assets will be preserved.`)) return;
    try {
      const { data } = await client.delete(`/categories/${item.id}`);
      toast.success(data.message || 'Category removed');
      await load();
    } catch (e) {
      toast.error(e.response?.data?.error || 'Could not remove category');
    }
  };

  const matches = (item) => {
    const term = query.trim().toLowerCase();
    const matchesText = !term || `${item.name} ${item.description || ''}`.toLowerCase().includes(term);
    const matchesType = filter === 'all' || (filter === 'parents' ? !item.parentId : Boolean(item.parentId));
    return matchesText && matchesType;
  };

  const rootGroups = useMemo(() => {
    const roots = items.filter((item) => !item.parentId)
      .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0) || a.name.localeCompare(b.name));
    const result = roots.map((root) => {
      const descendants = allDescendants(items, root.id);
      const childMatches = descendants.filter(matches);
      const rootMatches = matches(root);
      const showGroup = filter === 'subcategories' ? childMatches.length > 0 : rootMatches || childMatches.length > 0;
      return { root, descendants, childMatches, rootMatches, showGroup };
    }).filter((group) => group.showGroup);
    return result;
  }, [items, tree, query, filter]);

  const excludedParentIds = editing ? [editing, ...descendantsOf(items, editing)] : [];
  const filteredTree = tree.filter((item) => !excludedParentIds.includes(item.id));

  const toggleGroup = (id) => setCollapsed((current) => ({ ...current, [id]: !current[id] }));
  const expandAll = () => setCollapsed({});
  const collapseAll = () => setCollapsed(Object.fromEntries(parents.map((item) => [item.id, true])));

  return (
    <div className="th-categories space-y-5">
      <section className="th-categories-hero">
        <div className="th-categories-hero-glow" />
        <div className="th-categories-hero-content">
          <div className="min-w-0">
            <div className="th-categories-eyebrow"><FolderTree size={14} /> INVENTORY TAXONOMY</div>
            <h1>Asset categories</h1>
            <p>Build a clear structure for every asset your organisation manages.</p>
          </div>
          <div className="th-categories-actions">
            <Button variant="outline" onClick={seed} disabled={seeding} className="th-categories-seed">
              {seeding ? <Spinner size={15} /> : <RefreshCw size={15} />}
              {seeding ? 'Adding library…' : 'Add recommended categories'}
            </Button>
            <Button onClick={openCreate} className="th-categories-create">
              <Plus size={16} /> New category
            </Button>
          </div>
          <div className="th-categories-hero-mark" aria-hidden="true">
            <div className="th-categories-mark-ring ring-one" />
            <div className="th-categories-mark-ring ring-two" />
            <div className="th-categories-mark-core"><Layers3 size={26} /></div>
          </div>
        </div>
      </section>

      <section className="th-categories-metrics" aria-label="Category overview">
        <div className="th-category-metric">
          <span className="th-category-metric-icon metric-blue"><Tags size={18} /></span>
          <div><span className="th-category-metric-label">Total categories</span><strong>{items.length}</strong><small>Available in your library</small></div>
        </div>
        <div className="th-category-metric">
          <span className="th-category-metric-icon metric-green"><FolderTree size={18} /></span>
          <div><span className="th-category-metric-label">Parent categories</span><strong>{parents.length}</strong><small>Top-level groups</small></div>
        </div>
        <div className="th-category-metric">
          <span className="th-category-metric-icon metric-violet"><Layers3 size={18} /></span>
          <div><span className="th-category-metric-label">Subcategories</span><strong>{subcategories}</strong><small>Nested classifications</small></div>
        </div>
        <div className="th-category-metric th-category-metric-note">
          <span className="th-category-metric-icon metric-amber"><Package size={18} /></span>
          <div><span className="th-category-metric-label">Structured library</span><strong>{parents.length ? Math.round((subcategories / Math.max(items.length, 1)) * 100) : 0}%</strong><small>Categories organised under groups</small></div>
        </div>
      </section>

      {formOpen && (
        <Card className="th-category-form-card p-5">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <div className="th-category-form-kicker"><FolderPlus size={14} /> CATEGORY SETUP</div>
              <h2 className="font-semibold text-ink">{editing ? 'Edit category' : 'Create a category'}</h2>
              <p className="text-xs text-ink/60 mt-1">Use parent categories to keep your asset library organised.</p>
            </div>
            <button type="button" onClick={closeForm} className="th-category-icon-btn" aria-label="Close form"><X size={17} /></button>
          </div>
          <form onSubmit={submit} className="grid md:grid-cols-2 gap-4">
            <Input label="Category name" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Office Equipment" />
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-ink/70">Parent category</span>
              <span className="th-category-select-wrap">
                <select className="th-category-select" value={form.parentId} onChange={e => setForm({ ...form, parentId: e.target.value })}>
                  <option value="">None — top-level category</option>
                  {filteredTree.map(x => <option key={x.id} value={x.id}>{'— '.repeat(x.depth)}{x.name}</option>)}
                </select>
                <ChevronDown size={16} />
              </span>
            </label>
            <div className="md:col-span-2">
              <Input label="Description (optional)" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Briefly describe what belongs in this category" />
            </div>
            <div className="md:col-span-2 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={closeForm}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? <Spinner size={15} /> : <Check size={15} />}{saving ? 'Saving…' : editing ? 'Save changes' : 'Create category'}</Button>
            </div>
          </form>
        </Card>
      )}

      <section className="th-categories-library">
        <div className="th-categories-library-head">
          <div className="min-w-0">
            <div className="th-category-section-kicker"><Boxes size={14} /> CATEGORY LIBRARY</div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2>Category structure</h2>
              <span className="th-category-count">{items.length} active</span>
            </div>
            <p>Browse parent groups and their subcategories.</p>
          </div>
          <div className="th-category-view-tools">
            <button type="button" onClick={expandAll} className="th-category-text-action">Expand all</button>
            <span />
            <button type="button" onClick={collapseAll} className="th-category-text-action">Collapse all</button>
          </div>
        </div>

        <div className="th-categories-toolbar">
          <label className="th-category-search">
            <Search size={17} />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search categories..." aria-label="Search categories" />
            {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search"><X size={15} /></button>}
          </label>
          <label className="th-category-filter">
            <span className="sr-only">Filter categories</span>
            <select value={filter} onChange={e => setFilter(e.target.value)}>
              <option value="all">All categories</option>
              <option value="parents">Parent categories</option>
              <option value="subcategories">Subcategories</option>
            </select>
            <ChevronDown size={15} />
          </label>
          <span className="th-category-result-count">{rootGroups.reduce((sum, group) => sum + (filter === 'parents' ? (group.rootMatches ? 1 : 0) : filter === 'subcategories' ? group.childMatches.length : (group.rootMatches ? 1 : 0) + group.childMatches.length), 0)} results</span>
        </div>

        {loading ? (
          <div className="th-category-loading"><Spinner size={30} /><span>Loading your category library…</span></div>
        ) : !items.length ? (
          <div className="th-category-empty">
            <div className="th-category-empty-icon"><FolderTree size={25} /></div>
            <h3>Your category library is ready to build</h3>
            <p>Create your first category or add TraceHub’s recommended library to get started.</p>
            <div className="flex justify-center gap-2 flex-wrap"><Button onClick={openCreate}><Plus size={15} /> New category</Button><Button variant="outline" onClick={seed}><RefreshCw size={15} /> Recommended categories</Button></div>
          </div>
        ) : !rootGroups.length ? (
          <div className="th-category-empty compact">
            <Search size={22} />
            <h3>No matching categories</h3>
            <p>Try another search term or change the category filter.</p>
            <button type="button" onClick={() => { setQuery(''); setFilter('all'); }} className="th-category-text-action">Clear filters</button>
          </div>
        ) : (
          <div className="th-category-groups">
            {rootGroups.map(({ root, descendants, childMatches, rootMatches }) => {
              const isCollapsed = Boolean(collapsed[root.id]);
              const shownChildren = query.trim() || filter === 'subcategories'
                ? childMatches
                : filter === 'parents' ? [] : descendants;
              return (
                <article className="th-category-group" key={root.id}>
                  <div className="th-category-parent-row">
                    <button type="button" className="th-category-expand" onClick={() => toggleGroup(root.id)} aria-expanded={!isCollapsed} aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} ${root.name}`}>
                      {isCollapsed ? <ChevronRight size={17} /> : <ChevronDown size={17} />}
                    </button>
                    <span className="th-category-parent-icon"><FolderTree size={17} /></span>
                    <button type="button" className="th-category-parent-name" onClick={() => toggleGroup(root.id)}>
                      <strong>{root.name}</strong>
                      <small>{descendants.length} {descendants.length === 1 ? 'subcategory' : 'subcategories'}</small>
                    </button>
                    <span className="th-category-parent-tag">PARENT</span>
                    <div className="th-category-row-actions">
                      <button type="button" title={`Edit ${root.name}`} aria-label={`Edit ${root.name}`} onClick={() => startEdit(root)}><Pencil size={15} /></button>
                      <button type="button" title={`Deactivate ${root.name}`} aria-label={`Deactivate ${root.name}`} onClick={() => archive(root)}><Archive size={15} /></button>
                    </div>
                  </div>
                  {!isCollapsed && shownChildren.length > 0 && (
                    <div className="th-category-children">
                      {shownChildren.map((child) => (
                        <div className="th-category-child-row" key={child.id} style={{ paddingLeft: `${Math.max(0, (child.depth - 1) * 18)}px` }}>
                          <span className="th-category-child-branch" />
                          <span className="th-category-child-icon"><Layers3 size={15} /></span>
                          <div className="th-category-child-copy">
                            <strong>{child.name}</strong>
                            {child.description && <small>{child.description}</small>}
                          </div>
                          <span className="th-category-child-tag">SUBCATEGORY</span>
                          <div className="th-category-row-actions">
                            <button type="button" title={`Edit ${child.name}`} aria-label={`Edit ${child.name}`} onClick={() => startEdit(child)}><Pencil size={15} /></button>
                            <button type="button" title={`Deactivate ${child.name}`} aria-label={`Deactivate ${child.name}`} onClick={() => archive(child)}><Archive size={15} /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {!isCollapsed && descendants.length === 0 && (
                    <div className="th-category-no-children"><span>No subcategories yet</span><button type="button" onClick={() => { setEditing(null); setForm({ ...EMPTY, parentId: root.id }); setFormOpen(true); }}><Plus size={13} /> Add subcategory</button></div>
                  )}
                </article>
              );
            })}
          </div>
        )}
        <div className="th-categories-library-foot">
          <span><Sparkles size={14} /> Keep categories consistent to improve asset reporting.</span>
          <button type="button" onClick={() => setShowArchivedHint((value) => !value)} aria-expanded={showArchivedHint}><CircleHelp size={14} /> About categories</button>
        </div>
        {showArchivedHint && <div className="th-category-help">Parent categories group related asset types. Subcategories provide more detail for registration and reporting. Deactivated categories are removed from active selection lists while existing asset records are preserved.</div>}
      </section>
    </div>
  );
}
