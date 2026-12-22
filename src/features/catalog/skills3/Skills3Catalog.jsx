import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Link, useSearchParams, useLocation, useNavigate } from "react-router-dom";
import { LuSearch, LuX, LuArrowLeftRight, LuCrosshair } from "react-icons/lu";
import WeaponSprite from "../../../build/components/weapons/WeaponSprite";
import ScrollArrow from "../../../components/ScrollArrow";
import {
  skills, roles, weapons, groups, tags, costs, traits, weaponTypes,
  skillById, resolveCatalogWeapon, roleById, filterSkills, filterWeapons, filterRoles,
  compatibleSkills, compatibleWeapons, matchingEffectTags, highlightParts,
} from "./catalogModel.js";
import styles from "./Skills3Catalog.module.scss";

const PATH = "/catalog/skills-3";
const TABS = [
  { value: "skills", label: "Skills" },
  { value: "weapons", label: "Weapons" },
  { value: "roles", label: "Roles & Perks" },
];

function catalogUrl(view, filters = {}) {
  return `${PATH}?${new URLSearchParams({ view, ...filters })}`;
}

function Highlight({ text, query }) {
  return highlightParts(text, query).map((part, index) => part.match
    ? <mark key={index}>{part.text}</mark>
    : part.text);
}

function Icon({ filename, className = "" }) {
  return <img className={`${styles.skillIcon} ${className}`} src={`/skills3/icons/${filename}`} alt="" loading="lazy" decoding="async" />;
}

function Filter({ label, value, options, onChange }) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <select aria-label={label} value={value ?? ""} onChange={event => onChange(event.target.value)}>
        <option value="">All</option>
        {options.map(option => {
          const { value: id, label: name } = typeof option === "object"
            ? option : { value: String(option), label: String(option) };
          return <option key={id} value={id}>{name}</option>;
        })}
      </select>
    </label>
  );
}

function Chip({ children, accent = false }) {
  return <span className={`${styles.chip} ${accent ? styles.accent : ""}`}>{children}</span>;
}

function SkillCard({ skill, query, weapon }) {
  const related = compatibleWeapons(skill);
  const effectMatches = matchingEffectTags(skill, weapon);
  return (
    <article className={`${styles.card} ${styles.skillCard}`}>
      <div className={styles.cardHeader}>
        <Icon filename={skill.icon} />
        <div className={styles.heading}>
          <span className={styles.muted}>{skill.group}</span>
          <h2><Highlight text={skill.name} query={query} /></h2>
        </div>
        <div className={styles.cost} title="Skill Points">{skill.cost} <small>SP</small></div>
      </div>
      <p className={styles.description}><Highlight text={skill.desc} query={query} /></p>
      {(skill.tags.length > 0 || skill.roleIds.length > 0 || related.length > 0) && (
        <div className={styles.skillFooter}>
          {skill.tags.length > 0 && (
            <div className={styles.chips}>
              {skill.tags.map(tag => <Link key={tag} className={`${styles.chip} ${effectMatches.includes(tag) ? styles.accent : ""}`} to={catalogUrl("skills", { tag })}><Highlight text={tag} query={query} /></Link>)}
            </div>
          )}
          {skill.roleIds.length > 0 && (
            <div className={styles.associated}>
              <span>Role:</span>
              {skill.roleIds.map(id => <Link key={id} to={catalogUrl("roles", { role: id })}>{roleById.get(id)?.name}</Link>)}
            </div>
          )}
          {related.length > 0 && (
            <Link className={styles.actionLink} to={catalogUrl("weapons", { skill: skill.id })} aria-label={`${related.length} weapons matching effect tags`}>
              <LuArrowLeftRight aria-hidden="true" /> {related.length} matching weapons ›
            </Link>
          )}
        </div>
      )}
    </article>
  );
}

function WeaponCard({ weapon, query, effectSkill }) {
  const related = compatibleSkills(weapon);
  const effectMatches = matchingEffectTags(effectSkill, weapon);
  return (
    <article className={`${styles.card} ${styles.weaponCard}`}>
      <div className={styles.weaponImage} aria-hidden="true">
        {weapon.sprite_pos
          ? <WeaponSprite spritePos={weapon.sprite_pos} height={56} />
          : <LuCrosshair size={32} />}
      </div>
      <div className={styles.heading}>
        <span className={styles.muted}><Highlight text={weapon.slotLabel} query={query} /></span>
        <h2><Highlight text={weapon.name} query={query} /></h2>
      </div>
      <div className={styles.chips}>
        <Chip accent={effectMatches.some(tag => tag !== weapon.trait)}><Highlight text={weapon.typeLabel} query={query} /></Chip>
        <Chip accent={effectMatches.includes(weapon.trait)}><Highlight text={weapon.trait} query={query} /></Chip>
      </div>
      {effectMatches.length > 0 && <span className={styles.muted}>Effect match: {effectMatches.join(" / ")}</span>}
      {!weapon.legacyKey && (
        <span className={styles.muted}>Catalog-only entry · no legacy stats or sprite{weapon.classificationStatus === "inferred" ? " · slot/type to confirm" : ""}</span>
      )}
      <div className={styles.weaponActions}>
        <Link className={styles.actionLink} to={catalogUrl("skills", { weapon: weapon.key })}>
          <LuArrowLeftRight aria-hidden="true" /> {related.length} matching Skills ›
        </Link>
        {weapon.legacyKey && (
          <Link className={styles.secondaryLink} to={`/catalog/${encodeURIComponent(weapon.legacyKey)}`}>Weapon details ›</Link>
        )}
      </div>
    </article>
  );
}

function RoleCard({ role, query }) {
  return (
    <article className={styles.card}>
      <div className={styles.cardHeader}>
        <Icon filename={role.icon} />
        <div className={styles.heading}><h2><Highlight text={role.name} query={query} /></h2></div>
      </div>
      <p className={styles.description}><Highlight text={role.desc} query={query} /></p>
      <div className={styles.rolePerk}>
        <Icon filename={role.perk.icon} />
        <div>
          <span className={styles.eyebrow}>Role Perk</span>
          <h3><Highlight text={role.perk.name} query={query} /></h3>
          <p><Highlight text={role.perk.desc} query={query} /></p>
        </div>
      </div>
      <div className={styles.associated}>
        {role.skills.map(id => (
          <Link key={id} to={catalogUrl("skills", { skill: id })} className={styles.roleSkill}>
            <Icon filename={skillById.get(id).icon} />
            <Highlight text={skillById.get(id).name} query={query} />
          </Link>
        ))}
      </div>
      <Link className={styles.actionLink} to={catalogUrl("skills", { role: String(role.id) })}>View all associated Skills ›</Link>
    </article>
  );
}

const roleOptions = roles.map(role => ({ value: String(role.id), label: role.name }));
const slotOptions = [{ value: "primary", label: "Primary" }, { value: "secondary", label: "Secondary" }];

export default function Skills3Catalog() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const pendingParams = useRef(params);
  useLayoutEffect(() => {
    pendingParams.current = params;
  }, [params]);
  const filters = useMemo(() => Object.fromEntries(params), [params]);
  const view = TABS.some(tab => tab.value === filters.view) ? filters.view : "skills";
  const isWeapons = view === "weapons";
  const isRoles = view === "roles";
  const query = filters.q ?? "";

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [view, filters.skill, filters.weapon, filters.role, filters.tag]);

  function commitParams(next) {
    // Keep consecutive input events in sync even before Router commits a navigation.
    pendingParams.current = next;
    setParams(next, { replace: true, preventScrollReset: true });
  }

  function update(key, value) {
    const next = new URLSearchParams(pendingParams.current);
    if (value === "") next.delete(key);
    else next.set(key, value);
    commitParams(next);
  }

  const result = useMemo(() => {
    if (isWeapons) return filterWeapons(filters);
    if (isRoles) return filterRoles(query).filter(role => !filters.role || String(role.id) === filters.role);
    return filterSkills(filters);
  }, [filters, isWeapons, isRoles, query]);

  const weapon = resolveCatalogWeapon(filters.weapon);
  const skill = skillById.get(filters.skill);
  const total = isWeapons ? weapons.length : isRoles ? roles.length : skills.length;
  const role = roleById.get(filters.role);
  const context = [
    filters.weapon && (isWeapons ? `Weapon: ${weapon?.name ?? filters.weapon}` : `Effect tags matching ${weapon?.name ?? filters.weapon}`),
    filters.skill && (isWeapons ? `Effect tags of ${skill?.name ?? filters.skill}` : `Skill: ${skill?.name ?? filters.skill}`),
    isRoles && filters.role && `Role: ${role?.name ?? filters.role}`,
  ].filter(Boolean).join(" · ");
  const relationFilters = isWeapons ? ["weapon", "skill"] : isRoles ? ["role"] : ["skill", "weapon"];

  return (
    <main className={`${styles.page} ${!isWeapons && !isRoles ? styles.skillPage : ""}`}>
      {location.state?.fromExplorer && <button type="button" className="secondary" onClick={() => navigate(`/library-explorer${location.state.explorerSearch ?? ""}`, {state:{restoreQuery:location.state.explorerQuery,restoreScroll:true}})}>‹ Back to Library Explorer</button>}
      {location.state?.fromCompare && <button type="button" className="secondary" onClick={() => navigate(-1)}>‹ Back to comparison</button>}
      <section className={styles.catalogPanel} aria-label="Skills 3.0 catalog filters">
        <div className={styles.controls}>
          <nav className={styles.tabs} aria-label="Skills 3.0 catalog sections">
            {TABS.map(tab => (
              <Link key={tab.value} to={catalogUrl(tab.value)} aria-current={view === tab.value ? "page" : undefined} className={view === tab.value ? styles.activeTab : ""}>{tab.label}</Link>
            ))}
          </nav>
          <div className={`${styles.queryRow} ${isRoles ? styles.roleQueryRow : ""}`}>
          <label className={styles.search}>
            <LuSearch aria-hidden="true" size={20} />
            <input aria-label={isWeapons ? "Search weapons" : isRoles ? "Search roles and perks" : "Search skills"} type="search" value={query} onChange={event => update("q", event.target.value)} placeholder={isWeapons ? "Search name, type or trait..." : isRoles ? "Search roles or perks..." : "Search skill name, description or tag..."} />
          </label>
          <div className={styles.filters}>
            {isWeapons ? <>
              <Filter label="Weapon Slot" value={filters.slot} options={slotOptions} onChange={value => update("slot", value)} />
              <Filter label="Weapon Type" value={filters.type} options={weaponTypes} onChange={value => update("type", value)} />
              <Filter label="Weapon Trait" value={filters.trait} options={traits} onChange={value => update("trait", value)} />
            </> : !isRoles ? <>
              <Filter label="Skill Group" value={filters.group} options={groups} onChange={value => update("group", value)} />
              <Filter label="Tag" value={filters.tag} options={tags} onChange={value => update("tag", value)} />
              <Filter label="Skill Points" value={filters.cost} options={costs} onChange={value => update("cost", value)} />
              <Filter label="Associated Role" value={filters.role} options={roleOptions} onChange={value => update("role", value)} />
            </> : null}
          </div>
          </div>
          {context && (
            <div className={styles.context}>
              <div>
                <strong>{context}</strong>
                {isWeapons && skill && <p>{skill.desc}</p>}
                {!isWeapons && weapon && <p>{weapon.typeLabel} · {weapon.trait}{weapon.classificationStatus === "inferred" ? " · slot/type to confirm" : ""}</p>}
              </div>
              <button type="button" aria-label="Remove relationship filter" onClick={() => {
                const next = new URLSearchParams(pendingParams.current);
                relationFilters.forEach(key => next.delete(key));
                commitParams(next);
              }}><LuX /></button>
            </div>
          )}
          {isWeapons && <p className={styles.note}>Base weapons with a known Trait. Iconic variants and Overkill are not classified here. Weapon details use the current source data.</p>}
          {isWeapons && skill && <p className={styles.note}>Matches a Weapon Type or Trait explicitly tagged in the Skill. General Skills and other conditions are not inferred.</p>}
          {!isWeapons && weapon && <p className={styles.note}>Only Skills with explicit matching weapon effect tags are shown.</p>}
          <div className={styles.resultBar}>
            <span role="status" aria-live="polite">{result.length} / {total} {isWeapons ? "weapons" : isRoles ? "roles" : "skills"}</span>
            <div className={styles.resultActions}>
              <Link className={styles.secondaryLink} to="/catalog">Legacy Catalog ›</Link>
              <button type="button" onClick={() => commitParams(new URLSearchParams({ view }))}><LuX aria-hidden="true" /> Clear filters</button>
            </div>
          </div>
        </div>
      </section>
      {result.length ? (
        <div className={`${styles.results} ${isWeapons ? styles.weaponResults : isRoles ? "" : styles.skillResults}`}>
          {result.map(item => isWeapons
            ? <WeaponCard key={item.key} weapon={item} query={query} effectSkill={skill} />
            : isRoles
              ? <RoleCard key={item.id} role={item} query={query} />
              : <SkillCard key={item.id} skill={item} query={query} weapon={weapon} />
          )}
        </div>
      ) : <div className={styles.empty}>No matching results. Try clearing or changing the filters.</div>}
      <ScrollArrow onlyNearBottom={false} />
    </main>
  );
}
