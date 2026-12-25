import { useState } from "react";
import { Link } from "react-router-dom";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import { articleModules, categoryArticles, categoryGroups } from "@/data/navigation";

export function BlogNavigation() {
  const [value, setValue] = useState<string | null>(null);
  const close = () => setValue(null);
  return (
    <NavigationMenu
      className="desktop-nav"
      aria-label="主导航"
      value={value}
      onValueChange={setValue}
    >
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuLink
            render={<Link to="/" />}
            className={navigationMenuTriggerStyle()}
            onClick={close}
          >
            首页
          </NavigationMenuLink>
        </NavigationMenuItem>
        {articleModules.map((module) => (
          <NavigationMenuItem key={module.id} value={module.id}>
            <NavigationMenuTrigger>{module.label}</NavigationMenuTrigger>
            <NavigationMenuContent>
              <div
                className={`category-menu category-menu-${module.id} ${module.categories.length > 1 ? "category-menu-wide" : ""}`}
              >
                {module.categories.map((category) => {
                  const items = categoryArticles(category);
                  const groups = categoryGroups(category);
                  return (
                    <section key={category}>
                      <div className="category-menu-heading">
                        <Link to={`/articles?category=${encodeURIComponent(category)}`} onClick={close}>{category}</Link>
                        <small>{items.length} 篇</small>
                      </div>
                      {groups.length > 0
                        ? groups.map((group) => (
                            <div key={group.label} className="category-menu-track">
                              <div className="category-menu-subhead">{group.label}</div>
                              {group.articles.map((article) => (
                                <NavigationMenuLink
                                  key={article.slug}
                                  render={<Link to={`/articles/${article.slug}`} />}
                                  onClick={close}
                                >
                                  {article.title}
                                </NavigationMenuLink>
                              ))}
                            </div>
                          ))
                        : items.map((article) => (
                            <NavigationMenuLink
                              key={article.slug}
                              render={<Link to={`/articles/${article.slug}`} />}
                              onClick={close}
                            >
                              {article.title}
                            </NavigationMenuLink>
                          ))}
                    </section>
                  );
                })}
              </div>
            </NavigationMenuContent>
          </NavigationMenuItem>
        ))}
      </NavigationMenuList>
    </NavigationMenu>
  );
}
