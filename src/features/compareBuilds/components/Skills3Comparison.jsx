import { Link } from "react-router-dom";
import { effectiveSkillIds, freeSkillIds, getRole, skills3ById, usedSkills3Points } from "../../../build/skills3Model.js";
import { useLoadBuild } from "../../../hooks/useLoadBuild.js";
import styles from "./ComparisonGrid.module.scss";

export default function Skills3Comparison({ builds }) {
  const { loadBuild } = useLoadBuild();
  const selections = builds.map(effectiveSkillIds);
  const free = builds.map(freeSkillIds);
  const ids = [...new Set(selections.flatMap(set => [...set]))]
    .sort((a,b) => skills3ById.get(a)?.name.localeCompare(skills3ById.get(b)?.name));
  return <div className={styles.tableWrap} style={{"--build-count":builds.length}}>
    <table className={styles.table}>
      <colgroup><col className={styles.colFeature}/>{builds.map(b=><col key={b.id} className={styles.colBuild}/>)}</colgroup>
      <thead><tr><th>Skills 3.0</th>{builds.map(b=><th key={b.id}><button type="button" onClick={()=>loadBuild(b,{fromComparison:true})}>{b.name || "Unnamed build"}</button></th>)}</tr></thead>
      <tbody>
        <tr><th>Role</th>{builds.map(b=><td key={b.id}>{getRole(b)?.name ?? "—"}</td>)}</tr>
        <tr><th>Role Perk</th>{builds.map(b=><td key={b.id}>{getRole(b)?.perk.name ?? "—"}</td>)}</tr>
        <tr><th>Used SP</th>{builds.map(b=><td key={b.id}>{usedSkills3Points(b)}/51</td>)}</tr>
        {ids.map(id=><tr key={id}>
          <td><Link className={styles.skillLink} to={`/catalog/skills-3?view=skills&skill=${encodeURIComponent(id)}`} state={{fromCompare:true}}>{skills3ById.get(id)?.name ?? id}</Link></td>
          {builds.map((b,i)=><td key={b.id} className={selections[i].has(id)?styles.present:styles.absent}
            style={free[i].has(id)?{color:"#ffb96f",background:"#392719"}:undefined}>
            {free[i].has(id)?"Free · Role":selections[i].has(id)?`${skills3ById.get(id)?.cost} SP`:"—"}
          </td>)}
        </tr>)}
      </tbody>
    </table>
  </div>;
}
