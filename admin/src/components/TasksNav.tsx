// "My tasks" has two views until they become one page (audit PR 9/10): the list of what is due (/today) and the task board (/board).
// This switch sits on top of both so the board stays one tap away now that it has no menu item of its own.
import { NavLink } from "react-router-dom";
import { PillNav, pillTabCls } from "./PillNav";
import { useT } from "../context/LangContext";

export function TasksNav() {
  const t = useT();
  return (
    <PillNav label="My tasks" pinned={false} className="w-fit">
      <NavLink to="/today" className={({ isActive }) => pillTabCls(isActive)}>{t("List")}</NavLink>
      <NavLink to="/board" className={({ isActive }) => pillTabCls(isActive)}>{t("Board")}</NavLink>
    </PillNav>
  );
}
