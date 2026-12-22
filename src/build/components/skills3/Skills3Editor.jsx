import { useMemo, useState } from "react";
import { LuLock, LuCheck, LuSearch, LuRotateCcw } from "react-icons/lu";
import { Link } from "react-router-dom";
import { MAX_SKILL_POINTS } from "../../build.constants.js";
import { getRole, freeSkillIds, effectiveSkillIds, usedSkills3Points, toggleSkill3, selectRole3, resetSkills3, validateSkills3 } from "../../skills3Model.js";
import { roles, groups, tags, costs, skillById, filterSkills, matchingEffectTags, weaponByKey, highlightParts } from "../../../features/catalog/skills3/catalogModel.js";
import loadoutData from "../../../data/loadoutData.js";
import styles from "./Skills3Editor.module.scss";

function Filter({ label, value, onChange, options }) {
  return <label className={styles.field}><span>{label}</span>
    <select value={value} onChange={e => onChange(e.target.value)}>
      <option value="">All</option>
      {options.map(option => <option key={option} value={option}>{option}</option>)}
    </select>
  </label>;
}
function Icon({ icon, className }) {
  return <img className={className ?? styles.icon} src={`/skills3/icons/${icon}`} alt="" loading="lazy" />;
}
function Highlight({ text, query }) {
  return highlightParts(text, query).map((part, i) => part.match ? <mark key={i}>{part.text}</mark> : part.text);
}
export default function Skills3Editor({ build, setBuild }) {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [tag, setTag] = useState("");
  const [cost, setCost] = useState("");
  const [selection, setSelection] = useState("");
  const [weaponFilter, setWeaponFilter] = useState("");
  const role = getRole(build);
  const free = freeSkillIds(build);
  const selected = effectiveSkillIds(build);
  const points = usedSkills3Points(build);
  const issues = validateSkills3(build);
  const chosenWeapons = useMemo(() => ["primary", "secondary"].flatMap(slot => {
    const def = Object.values(loadoutData[slot]).find(item => item.key === build.loadout?.[slot]?.weaponKey);
    const weapon = weaponByKey.get(def?.baseWeaponKey ?? def?.key);
    return weapon ? [{ slot, weapon }] : [];
  }), [build.loadout]);
  const matchedWeapons = chosenWeapons.filter(({slot}) => weaponFilter === "both" || slot === weaponFilter);
  const results = filterSkills({q: query, group, tag, cost}).filter(skill =>
    (!selection || (selection === "selected" && selected.has(skill.id)) ||
      (selection === "available" && !selected.has(skill.id) && points + skill.cost <= MAX_SKILL_POINTS) ||
      (selection === "role" && free.has(skill.id))) &&
    (!weaponFilter || matchedWeapons.length === 0 || matchedWeapons.some(({weapon}) => matchingEffectTags(skill, weapon).length))
  );
  // Stable alphabetical cards avoid jumping when selected.
  return <div className={styles.editor}>
    <div className={styles.rolePanel}>
      <label className={styles.field}><span>Role</span>
        <select aria-label="Role" value={role?.id ?? ""} onChange={e => setBuild(prev => selectRole3(prev, e.target.value))}>
          <option value="">No role</option>
          {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </label>
      {role && <div className={styles.roleInfo}>
        <div className={styles.rolePerk}><Icon icon={role.perk.icon}/><div><strong>{role.perk.name}</strong><p>{role.perk.desc}</p></div></div>
        <div className={styles.freeChips}>{role.skills.map(id => <span key={id}><LuLock size={12}/><Icon icon={skillById.get(id)?.icon}/>{skillById.get(id)?.name}</span>)}</div>
        <Link to={`/catalog/skills-3?view=skills&role=${role.id}`}>View all associated skills ›</Link>
      </div>}
    </div>
    <div className={styles.pointsHud}>
      <div className={styles.pointsRow}>
        <strong role="status" aria-live="polite" className={points > MAX_SKILL_POINTS ? styles.invalid : ""}>{points}/{MAX_SKILL_POINTS} SP <small>· {MAX_SKILL_POINTS - points} left</small></strong>
        <span className={styles.freeLabel}>{free.size} free</span>
        <button className="secondary" type="button" disabled={!Object.keys(build.skills ?? {}).length} onClick={() => setBuild(resetSkills3)}><LuRotateCcw/> Reset skills</button>
      </div>
      <progress className={styles.progress} value={Math.min(points, MAX_SKILL_POINTS)} max={MAX_SKILL_POINTS} aria-label="Used skill points"/>
    </div>
    <div className={styles.controls}>
      {issues.length > 0 && <div role="alert" className={styles.invalid}>{issues.map(i => <div key={i.message}>{i.message}</div>)}</div>}
      <label className={styles.search}><LuSearch size={18}/><input type="search" aria-label="Search skills" placeholder="Search skills, descriptions or tags..." value={query} onChange={e => setQuery(e.target.value)}/></label>
      <div className={styles.filters}>
        <Filter label="Group" value={group} onChange={setGroup} options={groups}/>
        <Filter label="Tag" value={tag} onChange={setTag} options={tags}/>
        <Filter label="Cost" value={cost} onChange={setCost} options={costs}/>
        <label className={styles.field}><span>Selection</span><select value={selection} onChange={e => setSelection(e.target.value)}>
          <option value="">All</option><option value="selected">Selected</option><option value="available">Available</option><option value="role">Free from role</option>
        </select></label>
        {chosenWeapons.length > 0 && <label className={styles.field}><span>Weapon effect tags</span><select value={weaponFilter} onChange={e => setWeaponFilter(e.target.value)}>
          <option value="">All</option><option value="both">Equipped weapons</option>
          {chosenWeapons.map(({slot, weapon}) => <option key={slot} value={slot}>{weapon.name} · {weapon.trait}</option>)}
        </select></label>}
      </div>
      <div className={styles.resultBar}><span>{results.length} skills · {selected.size} selected</span><button type="button" className="secondary" onClick={() => {setQuery("");setGroup("");setTag("");setCost("");setSelection("");setWeaponFilter("");}}>Clear filters</button></div>
    </div>
    <div className={styles.grid}>
      {results.map(skill => {
        const granted = free.has(skill.id), active = selected.has(skill.id);
        const unaffordable = !active && points + skill.cost > MAX_SKILL_POINTS;
        return <button type="button" key={skill.id} className={[styles.card, granted ? styles.granted : active ? styles.selected : "", unaffordable ? styles.unaffordable : ""].join(" ")}
          aria-pressed={active} aria-label={`${skill.name}, ${granted ? "free from role, locked" : `${skill.cost} skill points`}`}
          disabled={granted || unaffordable}
          onClick={() => setBuild(prev => toggleSkill3(prev, skill.id))}>
          <div className={styles.cardHeader}>
            <Icon icon={skill.icon}/>
            <div className={styles.heading}><small>{skill.group}</small><strong><Highlight text={skill.name} query={query}/></strong></div>
            <span className={styles.cost}>{granted ? <><LuLock/> Free</> : <>{active && <LuCheck/>}{skill.cost} SP</>}</span>
          </div>
          <p><Highlight text={skill.desc} query={query}/></p>
          <div className={styles.tags}>{skill.tags.map(t => <span key={t}>{t}</span>)}</div>
        </button>;
      })}
    </div>
    {!results.length && <p className={styles.empty}>No skills match these filters.</p>}
  </div>;
}
