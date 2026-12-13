// "My tasks" has two views: the list of what is waiting on you (/today, every team role) and the task board (/board, content
// roles). The switch sits on top of both; a role without the board sees no switch.
import { NavLink } from "react-router-dom";
import { PillNav, pillTabCls } from "./PillNav";
import { useT } from "../context/LangContext";
import { useCan } from "../lib/can";

export function TasksNav() {
  const t = useT();
  if (!useCan()("content")) return null;
  return (
    <PillNav label="My tasks" pinned={false} className="w-fit">
      <NavLink to="/today" className={({ isActive }) => pillTabCls(isActive)}>{t("List")}</NavLink>
      <NavLink to="/board" className={({ isActive }) => pillTabCls(isActive)}>{t("Board")}</NavLink>
    </PillNav>
  );
}
