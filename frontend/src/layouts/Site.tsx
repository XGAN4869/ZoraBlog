import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowUpRight, BookOpen, LogOut, Menu, Search, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { authEnabled, useAuth } from "@/lib/auth";
import { authApi } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Toaster } from "@/components/ui/sonner";
import { BlogNavigation } from "@/components/BlogNavigation";
import {
  HeaderWinterOverlay,
  HeaderWinterToggle,
} from "@/components/HeaderWinterSkin";
import { useHeaderWinterSkin } from "@/hooks/use-header-winter-skin";
import { AnimatedThemeToggler } from "@/registry/magicui/animated-theme-toggler";
import { articleModules, categoryArticles, categoryTrackGroups } from "@/data/navigation";
import { articles, filterArticles } from "@/data/articles";
import "./Site.css";

const oauthErrors: Record<string, string> = {
  oauth_denied: "你取消了 GitHub 授权，可以重新尝试。",
  invalid_state: "这次登录已过期，请重新使用 GitHub 登录。",
  oauth_unavailable: "GitHub 登录暂未开放，请稍后再试。",
  oauth_failed: "暂时无法完成 GitHub 登录，请稍后重试。",
};

const navigation = [
  { label: "首页", to: "/" },
  { label: "文章", to: "/blog" },
  { label: "手记", to: "/blog?category=手记" },
];

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}

function Brand() {
  return (
    <Link className="brand" to="/" aria-label="Hi Zora 首页">
      <img className="brand-mark" src="/zora-icon.svg" alt="" width="40" height="40" />
    </Link>
  );
}

function Header({ onSearch }: { onSearch: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const loginURL = authApi.githubLoginURL(location.pathname + location.search + location.hash);
  const [loggingOut, setLoggingOut] = useState(false);
  const { enabled: winterEnabled, toggle: toggleWinter } = useHeaderWinterSkin();
  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try { await logout(); toast.success("已退出登录"); }
    catch (error) { toast.error(error instanceof Error ? error.message : "退出失败，请稍后重试"); }
    finally { setLoggingOut(false); }
  }
  return (
    <header className={`site-header${winterEnabled ? " site-header--winter" : ""}`}>
      {winterEnabled && <HeaderWinterOverlay />}
      <Brand />
      <BlogNavigation key={location.pathname + location.hash} />
      <div className="header-actions">
        <Button
          variant="ghost"
          className="search-trigger"
          onClick={onSearch}
          aria-label="搜索文章"
          aria-keyshortcuts="Control+K Meta+K"
          title="搜索文章（Ctrl+K）"
        >
          <Search />
          <span>搜索</span>
        </Button>
        <span className="action-divider" />
        <HeaderWinterToggle enabled={winterEnabled} onToggle={toggleWinter} />
        <AnimatedThemeToggler />
        {authEnabled && (user ? <DropdownMenu>
          <DropdownMenuTrigger asChild><button type="button" className="header-account" aria-label={`账户：${user.username}`}><UserRound size={16} /><span>{user.username}</span></button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="account-menu">
            <DropdownMenuLabel className="account-menu-label">{user.username}{user.email && <small>{user.email}</small>}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={loggingOut} onSelect={() => void handleLogout()}><LogOut />{loggingOut ? "正在退出" : "退出登录"}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu> : <Button
          asChild
          variant="ghost"
          size="icon"
          className="header-login"
        >
          <a href={loginURL} aria-label="使用 GitHub 登录" title="使用 GitHub 登录">
            <GitHubIcon />
          </a>
        </Button>)}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="mobile-menu"
              aria-label="打开导航菜单"
            >
              <Menu />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {articleModules.map((module) => (
              <DropdownMenuSub key={module.id}>
                <DropdownMenuSubTrigger>{module.label}</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {module.categories.map((category) => {
                    const trackGroups = categoryTrackGroups(category);
                    return (
                      <div key={category}>
                        <DropdownMenuLabel>{category}</DropdownMenuLabel>
                        {trackGroups.length > 0
                          ? trackGroups.map((group) => (
                              <div key={group.track}>
                                <DropdownMenuLabel className="mobile-track-label">
                                  {group.track}
                                </DropdownMenuLabel>
                                {group.articles.map((article) => (
                                  <DropdownMenuItem
                                    key={article.slug}
                                    onSelect={() => navigate(`/articles/${article.slug}`)}
                                  >
                                    {article.title}
                                  </DropdownMenuItem>
                                ))}
                              </div>
                            ))
                          : categoryArticles(category).map((article) => (
                              <DropdownMenuItem
                                key={article.slug}
                                onSelect={() => navigate(`/articles/${article.slug}`)}
                              >
                                {article.title}
                              </DropdownMenuItem>
                            ))}
                      </div>
                    );
                  })}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            ))}
            <DropdownMenuSeparator />
            {navigation.map((item) => (
              <DropdownMenuItem
                key={item.to}
                onSelect={() => navigate(item.to)}
              >
                {item.label}
              </DropdownMenuItem>
            ))}
            {authEnabled && (user ? <><DropdownMenuSeparator /><DropdownMenuLabel>{user.username}</DropdownMenuLabel><DropdownMenuItem disabled={loggingOut} onSelect={() => void handleLogout()}>退出登录</DropdownMenuItem></> : <DropdownMenuItem asChild><a href={loginURL}>使用 GitHub 登录</a></DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

function SearchDialog({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const results = filterArticles(query);
  const navigate = useNavigate();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="search-dialog"
        aria-describedby="search-description"
      >
        <DialogHeader>
          <DialogTitle>搜索文章</DialogTitle>
          <DialogDescription id="search-description" className="sr-only">
            搜索博客文章
          </DialogDescription>
        </DialogHeader>
        <div className="search-field">
          <Search />
          <Input
            aria-label="搜索文章"
            placeholder="搜索文章、技术或关键词…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && results[0]) {
                setOpen(false);
                navigate(`/articles/${results[0].slug}`);
              }
            }}
          />
          {query && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="清空搜索"
              onClick={() => setQuery("")}
            >
              <X />
            </Button>
          )}
        </div>
        <div className="search-results">
          {results.length ? (
            results.map((article) => (
              <Link
                key={article.slug}
                to={`/articles/${article.slug}`}
                onClick={() => setOpen(false)}
              >
                <BookOpen />
                <div>
                  <span>{article.title}</span>
                  <small>
                    {article.category} · {article.readTime} 分钟
                  </small>
                </div>
                <ArrowUpRight />
              </Link>
            ))
          ) : (
            <div className="empty-search">
              <Search />
              <p>还没有找到相关文章</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Footer() {
  return (
    <footer className="site-footer shell">
      <Brand />
      <span>© {new Date().getFullYear()} Zora</span>
      <a href="#top" aria-label="回到顶部">
        回到顶部
        <ArrowUpRight />
      </a>
    </footer>
  );
}

export function Site({ children }: { children: ReactNode }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const error = params.get("auth_error");
    if (!error) return;
    toast.error(oauthErrors[error] ?? oauthErrors.oauth_failed, { id: "github-login-error" });
    params.delete("auth_error");
    const search = params.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : "", hash: location.hash }, { replace: true });
  }, [location.pathname, location.search, location.hash, navigate]);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);
  useEffect(() => {
    document.title =
      location.pathname === "/blog"
        ? "博客 · Hi Zora"
        : location.pathname.startsWith("/articles/")
          ? `${articles.find((article) => `/articles/${article.slug}` === location.pathname)?.title ?? "文章"} · Hi Zora`
          : "Hi Zora · 前端开发与创造";
    const frame = requestAnimationFrame(() => {
      if (location.hash && location.hash !== "#top")
        document.getElementById(location.hash.slice(1))?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "instant"
            : "smooth",
        });
      else {
        window.scrollTo({ top: 0, behavior: "instant" });
        document.querySelector(".home-page")?.scrollTo({ top: 0, behavior: "instant" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);
  return (
    <div
      id="top"
      className={
        articles.some(
          (article) => location.pathname === `/articles/${article.slug}`,
        )
          ? "article-layout"
          : location.pathname === "/" ? "home-layout" : undefined
      }
    >
      <a href="#main-content" className="skip-link">
        跳转到主要内容
      </a>
      <Header onSearch={() => setSearchOpen(true)} />
      <div id="main-content" tabIndex={-1}>
        {children}
      </div>
      {location.pathname !== "/" && <Footer />}
      <SearchDialog open={searchOpen} setOpen={setSearchOpen} />
      <Toaster position="bottom-right" />
    </div>
  );
}
