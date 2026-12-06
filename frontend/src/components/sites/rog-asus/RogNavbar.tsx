"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useRef, useEffect, useCallback } from "react";
import "./RogNavbar.css";
import RogSearchOverlay from "./universal/RogSearchOverlay";
import {
  RogApi,
  getCustomerUser,
  getCustomerToken,
  clearCustomerAuth,
  CUSTOMER_AUTH_CHANGED_EVENT,
  CUSTOMER_ORDERS_UPDATED_EVENT,
  type CustomerProfileDto,
  type OrderDto,
} from "@/lib/api-client";
import { unifiedLogin } from "@/lib/unified-auth";
import { useCart } from "@/lib/cart";

type NavItem = {
  label: string;
  href: string;
  hasMega?: boolean;
};

const NAV_ITEMS: NavItem[] = [
  { label: "MUA HÀNG", href: "/vn/store" },
  { label: "SẢN PHẨM", href: "#", hasMega: true },
  { label: "SÁNG TẠO", href: "/vn/innovations" },
  { label: "TẢI XUỐNG", href: "/vn/downloads" },
  { label: "CỘNG ĐỒNG", href: "/vn/community" },
  { label: "NỔI BẬT", href: "/vn/events" },
  { label: "HỖ TRỢ", href: "/vn/support" },
  { label: "ĐẠI LÝ", href: "/vn/where-to-buy" },
];

type MegaItem = {
  label: string;
  href: string;
  sub?: boolean;
  badge?: string;
};

const MEGA_COLUMNS: { col: number; items: MegaItem[] }[] = [
  {
    col: 1,
    items: [
      { label: "Laptop Gaming ASUS ROG", href: "/vn/laptops-group" },
      { label: "Phones & Mobile", href: "/vn/phones-group/allmodels" },
      { label: "Samsung Galaxy Z Fold Series", href: "/vn/smartphones/galaxy-z-fold8-ultra", sub: true },
      { label: "Apple iPhone Pro & Duo Series", href: "/vn/iphone-18-pro", sub: true },
      { label: "Apple iPad Pro Series", href: "/vn/ipad-pro", sub: true },
      { label: "Apple MacBook Pro Series", href: "/vn/macbook-pro/proled-xdr-display", sub: true },
      { label: "ASUS ROG Phone Series", href: "/vn/phones/rog-phone-7", sub: true },
      { label: "MÁY BỘ PC GAMING", href: "/vn/desktops-group" },
      { label: "Gaming Handhelds", href: "/vn/gaming-handhelds-group" },
    ],
  },
  {
    col: 2,
    items: [
      { label: "Bo mạch chủ", href: "/vn/motherboards-group" },
      { label: "Card Đồ họa", href: "/vn/graphics-cards-group" },
      { label: "Màn hình", href: "/vn/monitors-group" },
      { label: "Nguồn máy tính", href: "/vn/power-supply-units-group" },
      { label: "Thiết bị mạng", href: "/vn/networking-group/allmodels" },
      { label: "Cases", href: "/vn/cases-group/allmodels" },
      { label: "Làm mát", href: "/vn/cooling-group" },
    ],
  },
  {
    col: 3,
    items: [
      { label: "Dock VGA gắn ngoài", href: "/vn/external-graphics-docks-group/allmodels" },
      { label: "Bàn phím", href: "/vn/keyboards-group" },
      { label: "Chuột & Lót chuột", href: "/vn/mice-mouse-pads-group" },
      { label: "Tai nghe & audio", href: "/vn/headsets-audio-group" },
      { label: "Apparel, Bags, & Gear", href: "/vn/apparel-bags-gear-group" },
      { label: "Streaming Kits", href: "/vn/streaming-kits-group/allmodels" },
      { label: "Tay cầm", href: "/vn/controllers-group/allmodels" },
      { label: "Ổ lưu trữ", href: "/vn/storage/rog-strix-arion-model" },
      { label: "Protection and Gadgets", href: "/vn/protection-and-gadgets-group" },
      { label: "Docks, Chargers and Cables", href: "/vn/docks-chargers-and-cables-group" },
    ],
  },
];

/* Brand Logo (Đồng Tháp DIVO) */
function BrandWordmark() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/sites/rog-asus/img/dong-thap-divo-logo.png"
      alt="Đồng Tháp DIVO"
      className="rog-nav-logo-img"
      width={111}
      height={38}
      style={{
        display: "block",
        height: "36px",
        maxHeight: "36px",
        width: "auto",
        maxWidth: "155px",
        objectFit: "contain",
      }}
      draggable={false}
    />
  );
}

/* DINO wordmark (right header brand mark replacing ASUS) */
function DinoWordmark() {
  return (
    <span className="rog-nav-dino" aria-hidden="true">
      DINO
    </span>
  );
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M16.045 16.645a7.5 7.5 0 11.707-.707l4.254 4.254-.707.707-4.254-4.254zm-.342-1.049A6.5 6.5 0 106.51 6.404a6.5 6.5 0 009.193 9.192z"
        fill="currentColor"
      />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 2a4 4 0 00-4 4v2.1c0 .8-.3 1.5-.9 2.1L5.5 12c-.7.7-1 1.7-.8 2.6.2.9.9 1.6 1.8 1.8 3.6.5 7.4.5 11 0 .9-.2 1.6-.9 1.8-1.8.2-.9-.1-1.9-.8-2.6l-1.6-1.8c-.6-.6-.9-1.3-.9-2.1V6a4 4 0 00-4-4zm-2.5 16a2.5 2.5 0 005 0h-5z"
        fill="currentColor"
      />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3 4h2.2l2.6 11.1c.2.8.9 1.4 1.7 1.4h9.6c.8 0 1.5-.6 1.7-1.4L22 7H6.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="19.5" r="1.5" fill="currentColor" />
      <circle cx="18" cy="19.5" r="1.5" fill="currentColor" />
    </svg>
  );
}

function HamburgerIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M20 6H4v1h16V6zm0 5.5H4v1h16v-1zM4 17h16v1H4v-1z"
        fill="currentColor"
      />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 12c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm0 2c-3.33 0-10 1.67-10 5v3h20v-3c0-3.33-6.67-5-10-5z"
        fill="currentColor"
      />
    </svg>
  );
}

function getOrderNotifKey(order: Pick<OrderDto, "orderCode" | "status">): string {
  return `${order.orderCode}:${order.status}`;
}

function getOrderNotifStorageKey(email?: string): string {
  return `rog_read_notifs_${(email || "guest").toLowerCase()}`;
}

function loadReadNotifKeys(email?: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(getOrderNotifStorageKey(email));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function formatNotifMessage(order: OrderDto): { title: string; color: string } {
  switch (order.status) {
    case "Confirmed":
      return { title: "Admin đã duyệt & xác nhận đơn hàng", color: "#38bdf8" };
    case "Shipping":
      return {
        title: order.shippingCarrier
          ? `Đang giao qua ${order.shippingCarrier}${order.trackingNumber ? ` · Mã vận đơn ${order.trackingNumber}` : ""}`
          : "Đơn hàng đang trên đường giao đến bạn",
        color: "#f59e0b",
      };
    case "Completed":
      return { title: "Đơn hàng đã hoàn tất giao hàng", color: "#22c55e" };
    case "Cancelled":
      return { title: "Đơn hàng đã bị hủy", color: "#ef4444" };
    default:
      return { title: "Đơn hàng mới đang chờ Admin xác nhận", color: "#a1a1aa" };
  }
}

export default function RogNavbar() {
  const router = useRouter();
  const { count: cartCount, ready: cartReady } = useCart();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [orderNotifs, setOrderNotifs] = useState<OrderDto[]>([]);
  const [readNotifKeys, setReadNotifKeys] = useState<string[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authStatus, setAuthStatus] = useState<string | null>(null);
  const [loggedInUser, setLoggedInUser] = useState<CustomerProfileDto | null>(null);
  const [navItems, setNavItems] = useState(NAV_ITEMS);
  const [megaColumns, setMegaColumns] = useState(MEGA_COLUMNS);
  const megaTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const notifContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    RogApi.getSiteConfig()
      .then((cfg) => {
        const configRecord = cfg as Record<string, unknown> | undefined;
        if (configRecord && typeof configRecord.megaMenuJson === "string" && configRecord.megaMenuJson.trim()) {
          try {
            const parsed = JSON.parse(configRecord.megaMenuJson);
            if (Array.isArray(parsed)) {
              setMegaColumns(parsed);
            }
          } catch {}
        }
        if (configRecord && typeof configRecord.navItemsJson === "string" && configRecord.navItemsJson.trim()) {
          try {
            const parsedNav = JSON.parse(configRecord.navItemsJson);
            if (Array.isArray(parsedNav)) {
              setNavItems(parsedNav);
            }
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  const refreshOrderNotifs = useCallback(async (userOverride?: CustomerProfileDto | null) => {
    const token = getCustomerToken();
    const user = userOverride !== undefined ? userOverride : getCustomerUser();
    if (!token || !user) {
      setOrderNotifs([]);
      setReadNotifKeys([]);
      return;
    }
    setNotifLoading(true);
    try {
      const orders = await RogApi.getMyOrders(token);
      setOrderNotifs(Array.isArray(orders) ? orders : []);
      setReadNotifKeys(loadReadNotifKeys(user.email));
    } catch {
      // Keep previous notifications on transient network error
    } finally {
      setNotifLoading(false);
    }
  }, []);

  useEffect(() => {
    const syncAuth = () => {
      const saved = getCustomerUser();
      setLoggedInUser(saved);
      if (saved) {
        setReadNotifKeys(loadReadNotifKeys(saved.email));
        void refreshOrderNotifs(saved);
      } else {
        setOrderNotifs([]);
        setReadNotifKeys([]);
      }
    };

    queueMicrotask(syncAuth);

    const onAuthChange = () => syncAuth();
    const onOrdersUpdated = () => void refreshOrderNotifs();
    const onFocus = () => {
      if (getCustomerToken()) void refreshOrderNotifs();
    };

    window.addEventListener(CUSTOMER_AUTH_CHANGED_EVENT, onAuthChange);
    window.addEventListener(CUSTOMER_ORDERS_UPDATED_EVENT, onOrdersUpdated);
    window.addEventListener("focus", onFocus);

    const interval = window.setInterval(() => {
      if (getCustomerToken()) void refreshOrderNotifs();
    }, 20000);

    return () => {
      window.removeEventListener(CUSTOMER_AUTH_CHANGED_EVENT, onAuthChange);
      window.removeEventListener(CUSTOMER_ORDERS_UPDATED_EVENT, onOrdersUpdated);
      window.removeEventListener("focus", onFocus);
      window.clearInterval(interval);
    };
  }, [refreshOrderNotifs]);

  useEffect(() => {
    if (!notifOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [notifOpen]);

  const unreadNotifCount = loggedInUser
    ? orderNotifs.filter((o) => !readNotifKeys.includes(getOrderNotifKey(o))).length
    : 0;

  const markNotifRead = (keys: string[]) => {
    if (!loggedInUser || keys.length === 0) return;
    const merged = Array.from(new Set([...readNotifKeys, ...keys]));
    setReadNotifKeys(merged);
    try {
      window.localStorage.setItem(getOrderNotifStorageKey(loggedInUser.email), JSON.stringify(merged));
    } catch {}
  };

  const handleMouseEnter = () => {
    if (megaTimeoutRef.current) {
      clearTimeout(megaTimeoutRef.current);
      megaTimeoutRef.current = null;
    }
    setMegaOpen(true);
  };

  const handleMouseLeave = () => {
    megaTimeoutRef.current = setTimeout(() => {
      setMegaOpen(false);
    }, 200);
  };

  useEffect(() => {
    return () => {
      if (megaTimeoutRef.current) {
        clearTimeout(megaTimeoutRef.current);
      }
    };
  }, []);

  return (
    <header className="rog-nav">
      <div className="rog-nav-inner">
        <button
          type="button"
          className="rog-nav-burger"
          aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
          aria-expanded={menuOpen}
          aria-controls="rog-nav-mobile-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <HamburgerIcon />
        </button>

        <Link
          className="rog-nav-logo"
          href="/"
          aria-label="Đồng Tháp DIVO — Trang chủ"
        >
          <BrandWordmark />
        </Link>

        <nav className="rog-nav-menu" aria-label="Điều hướng chính">
          {navItems.map((item) =>
            item.hasMega ? (
              <div
                key={item.label}
                className={`rog-nav-item-wrap${megaOpen ? " is-active" : ""}`}
                onMouseEnter={handleMouseEnter}
                onMouseLeave={handleMouseLeave}
              >
                <button
                  type="button"
                  className="rog-nav-menu-btn"
                  onClick={() => setMegaOpen(!megaOpen)}
                  aria-expanded={megaOpen}
                >
                  {item.label}
                </button>

                {megaOpen && (
                  <div className="rog-mega-menu" role="menu">
                    <div className="rog-mega-columns">
                      {megaColumns.map((col) => (
                        <div key={col.col} className="rog-mega-col">
                          {col.items.map((sub) => (
                            <Link
                              key={sub.label}
                              href={sub.href}
                              className={`rog-mega-link${sub.sub ? " is-sub" : ""}`}
                              onClick={() => setMegaOpen(false)}
                            >
                              {sub.label}
                              {sub.badge && <span className="rog-mega-badge">{sub.badge}</span>}
                            </Link>
                          ))}
                        </div>
                      ))}
                    </div>

                    <div className="rog-mega-bottom">
                      <Link
                        href="/vn/rog-saga-group"
                        className="rog-mega-bottom-link"
                        onClick={() => setMegaOpen(false)}
                      >
                        ROG SAGA
                      </Link>
                      <a
                        href="https://www.asus.com/campaign/tuf-gaming/vn/index.html"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rog-mega-bottom-link"
                      >
                        <svg
                          viewBox="0 0 16 16"
                          width="13"
                          height="13"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          aria-hidden="true"
                          className="rog-mega-ext-icon"
                        >
                          <path
                            d="M13 8.5V13a1 1 0 01-1 1H3a1 1 0 01-1-1V4a1 1 0 011-1h4.5M10 2h4v4M8.5 7.5L13.5 2.5"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <span>ASUS TUF Gaming</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                key={item.label}
                href={item.href}
                className="rog-nav-link"
              >
                {item.label}
              </Link>
            )
          )}
        </nav>

        <div className="rog-nav-right">
          <Link
            className="rog-nav-asus"
            href="/"
            aria-label="DINO — Đồng Tháp DIVO"
          >
            <DinoWordmark />
          </Link>
          <span className="rog-nav-divider" aria-hidden="true" />
          <button
            id="searchButton"
            type="button"
            tabIndex={0}
            className="rog-nav-icon searchButton Header__searchButton__NyfWa"
            aria-label="Search, type and press enter to search"
            aria-haspopup="dialog"
            aria-controls="searchHeaderPanel"
            onClick={() => setSearchOpen(true)}
            style={{ background: "transparent", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <SearchIcon />
          </button>
          <div ref={notifContainerRef} style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
            <button
              type="button"
              className="rog-nav-icon rog-nav-bell"
              aria-label={`Thông báo${unreadNotifCount > 0 ? ` (${unreadNotifCount} chưa đọc)` : ""}`}
              aria-expanded={notifOpen}
              style={{ position: "relative" }}
              onClick={() => {
                const next = !notifOpen;
                setNotifOpen(next);
                if (next && loggedInUser) {
                  void refreshOrderNotifs(loggedInUser);
                }
              }}
            >
              <BellIcon />
              {unreadNotifCount > 0 && (
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    top: "-4px",
                    right: "-6px",
                    minWidth: "16px",
                    height: "16px",
                    padding: "0 4px",
                    borderRadius: "8px",
                    background: "#ff0036",
                    color: "#fff",
                    fontSize: "10px",
                    fontWeight: 800,
                    lineHeight: "16px",
                    textAlign: "center",
                  }}
                >
                  {unreadNotifCount > 99 ? "99+" : unreadNotifCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                role="dialog"
                aria-label="Thông báo đơn hàng"
                style={{
                  position: "fixed",
                  top: "64px",
                  right: "20px",
                  width: "min(380px, calc(100vw - 24px))",
                  maxHeight: "460px",
                  overflowY: "auto",
                  background: "#111116",
                  border: "1px solid #2c2c36",
                  borderTop: "2px solid #ff0036",
                  borderRadius: "4px",
                  boxShadow: "0 18px 48px rgba(0,0,0,0.8)",
                  zIndex: 1200,
                  color: "#fff",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "12px 14px",
                    borderBottom: "1px solid #22222a",
                  }}
                >
                  <span style={{ fontSize: "12px", fontWeight: 800, letterSpacing: "1px", textTransform: "uppercase" }}>
                    Thông báo đơn hàng
                  </span>
                  {loggedInUser && unreadNotifCount > 0 && (
                    <button
                      type="button"
                      onClick={() => markNotifRead(orderNotifs.map(getOrderNotifKey))}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#ff5c7a",
                        fontSize: "11px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Đánh dấu đã đọc
                    </button>
                  )}
                </div>

                {!loggedInUser ? (
                  <div style={{ padding: "18px 16px", textAlign: "center", fontSize: "13px", color: "#a1a1aa" }}>
                    <p style={{ margin: "0 0 12px" }}>
                      Đăng nhập tài khoản thành viên để nhận thông báo duyệt đơn và giao hàng trực tiếp.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        setUserModalOpen(true);
                      }}
                      style={{
                        background: "#ff0036",
                        color: "#fff",
                        border: "none",
                        borderRadius: "3px",
                        padding: "9px 14px",
                        fontSize: "12px",
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      ĐĂNG NHẬP NGAY
                    </button>
                  </div>
                ) : notifLoading && orderNotifs.length === 0 ? (
                  <div style={{ padding: "20px 16px", fontSize: "13px", color: "#a1a1aa", textAlign: "center" }}>
                    Đang tải thông báo...
                  </div>
                ) : orderNotifs.length === 0 ? (
                  <div style={{ padding: "20px 16px", fontSize: "13px", color: "#a1a1aa", textAlign: "center" }}>
                    Bạn chưa có cập nhật đơn hàng nào.
                  </div>
                ) : (
                  <div>
                    {orderNotifs.slice(0, 12).map((order) => {
                      const key = getOrderNotifKey(order);
                      const isUnread = !readNotifKeys.includes(key);
                      const meta = formatNotifMessage(order);
                      return (
                        <Link
                          key={order.orderCode}
                          href={`/vn/orders/${order.orderCode}`}
                          onClick={() => {
                            markNotifRead([key]);
                            setNotifOpen(false);
                          }}
                          style={{
                            display: "block",
                            padding: "12px 14px",
                            borderBottom: "1px solid #1e1e26",
                            background: isUnread ? "rgba(255, 0, 54, 0.08)" : "transparent",
                            textDecoration: "none",
                            color: "#fff",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "4px" }}>
                            <span style={{ fontSize: "12px", fontWeight: 800, color: "#fff" }}>
                              Đơn #{order.orderCode}
                            </span>
                            <span style={{ fontSize: "11px", fontWeight: 700, color: meta.color }}>
                              {isUnread ? "● " : ""}
                              {order.statusText || order.status}
                            </span>
                          </div>
                          <div style={{ fontSize: "12px", color: "#d4d4d8", lineHeight: 1.4 }}>{meta.title}</div>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#71717a", marginTop: "6px" }}>
                            <span>{order.total.toLocaleString("vi-VN")} ₫</span>
                            <span>{new Date(order.createdAt).toLocaleString("vi-VN")}</span>
                          </div>
                        </Link>
                      );
                    })}
                    <Link
                      href="/vn/account"
                      onClick={() => setNotifOpen(false)}
                      style={{
                        display: "block",
                        padding: "10px 14px",
                        textAlign: "center",
                        fontSize: "12px",
                        fontWeight: 700,
                        color: "#ff5c7a",
                        textDecoration: "none",
                        background: "#0b0b0f",
                      }}
                    >
                      Xem tất cả đơn hàng của tôi →
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
          <Link
            className="rog-nav-icon"
            href="/vn/cart"
            aria-label={`Giỏ hàng${cartCount > 0 ? ` (${cartCount} sản phẩm)` : ""}`}
            style={{ position: "relative" }}
          >
            <CartIcon />
            {cartReady && cartCount > 0 && (
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  top: "-4px",
                  right: "-6px",
                  minWidth: "16px",
                  height: "16px",
                  padding: "0 4px",
                  borderRadius: "8px",
                  background: "#ff0036",
                  color: "#fff",
                  fontSize: "10px",
                  fontWeight: 800,
                  lineHeight: "16px",
                  textAlign: "center",
                }}
              >
                {cartCount > 99 ? "99+" : cartCount}
              </span>
            )}
          </Link>
          <button
            type="button"
            className="rog-nav-icon rog-nav-user"
            aria-label="Tài khoản ASUS / ROG Member"
            onClick={() => setUserModalOpen(true)}
          >
            <UserIcon />
          </button>
        </div>
      </div>

      <div
        id="rog-nav-mobile-menu"
        className={`rog-nav-mobile-menu${menuOpen ? " is-open" : ""}`}
        aria-hidden={!menuOpen}
        inert={!menuOpen}
      >
        <nav aria-label="Điều hướng chính (di động)">
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <div style={{ marginTop: 16, borderTop: "1px solid #333", paddingTop: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            <span style={{ fontSize: 11, color: "#888", textTransform: "uppercase", letterSpacing: 1 }}>Sản phẩm mới</span>
            <Link
              href="/vn/gaming-handhelds-group"
              onClick={() => setMenuOpen(false)}
              style={{ color: "#ff0036", fontWeight: 700 }}
            >
              ★ Gaming Handhelds (ROG Ally)
            </Link>
            <Link
              href="/vn/laptops/rog-zephyrus/rog-zephyrus-duo-2026"
              onClick={() => setMenuOpen(false)}
              style={{ color: "#ff0036", fontWeight: 700 }}
            >
              ★ ROG Zephyrus Duo (2026)
            </Link>
            <Link
              href="/vn/graphics-cards/rog-matrix/rog-matrix-rtx5090-p32g-30th"
              onClick={() => setMenuOpen(false)}
              style={{ color: "#ff0036", fontWeight: 700 }}
            >
              ★ ROG Matrix RTX 5090 (30th)
            </Link>
            <Link
              href="/vn/laptops/rog-zephyrus/rog-zephyrus-g16-2025-gu605"
              onClick={() => setMenuOpen(false)}
              style={{ color: "#ff0036", fontWeight: 700 }}
            >
              ★ ROG Zephyrus G16 (2025)
            </Link>
            <Link
              href="/vn/laptops/rog-flow/rog-flow-z13-kjp"
              onClick={() => setMenuOpen(false)}
              style={{ color: "#ff0036", fontWeight: 700 }}
            >
              ★ ROG Flow Z13-KJP
            </Link>
          </div>
        </nav>
      </div>

      {/* ASUS & ROG VIP Account Modal */}
      {userModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tài khoản thành viên ROG VIP"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.8)",
            backdropFilter: "blur(8px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
          }}
          onClick={() => setUserModalOpen(false)}
        >
          <div
            style={{
              background: "#111116",
              border: "1px solid #ff0036",
              borderRadius: "4px",
              maxWidth: "460px",
              width: "100%",
              padding: "36px 32px",
              color: "#fff",
              position: "relative",
              boxShadow: "0 20px 60px rgba(0, 0, 0, 0.9), 0 0 40px rgba(255, 0, 54, 0.25)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setUserModalOpen(false)}
              aria-label="Đóng cửa sổ"
              style={{
                position: "absolute",
                top: "16px",
                right: "16px",
                background: "transparent",
                border: "none",
                color: "#888",
                fontSize: "22px",
                cursor: "pointer",
                padding: "4px 8px",
              }}
            >
              ✕
            </button>

            <div style={{ textAlign: "center", marginBottom: "24px" }}>
              <span style={{ color: "#ff0036", fontSize: "11px", fontWeight: 800, letterSpacing: "2px" }}>
                {"// ASUS & ROG MEMBER"}
              </span>
              <h3 style={{ fontSize: "22px", fontWeight: 900, margin: "8px 0 6px 0", textTransform: "uppercase" }}>
                {loggedInUser ? "THÔNG TIN THÀNH VIÊN" : "ĐĂNG NHẬP THÀNH VIÊN"}
              </h3>
              <p style={{ color: "#888", fontSize: "13px", margin: 0 }}>
                {loggedInUser
                  ? "Đặc quyền bảo hành VIP ROG On-site và quyền ưu tiên sự kiện."
                  : "Hưởng trọn vẹn đặc quyền bảo hành VIP, ưu đãi sinh nhật & điểm thưởng ROG Elite."}
              </p>
            </div>

            {loggedInUser ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div style={{ background: "#181820", padding: "16px", borderRadius: "4px", border: "1px solid #333" }}>
                  <div style={{ fontSize: "12px", color: "#888", marginBottom: "4px" }}>TÀI KHOẢN ĐANG ĐĂNG NHẬP</div>
                  <div style={{ fontSize: "18px", fontWeight: 800, color: "#fff" }}>{loggedInUser.fullName || loggedInUser.email}</div>
                  <div style={{ fontSize: "12px", color: "#aaa", marginTop: "2px" }}>{loggedInUser.email}</div>
                  <div style={{ display: "inline-block", marginTop: "8px", background: "#ff0036", color: "#fff", fontSize: "11px", fontWeight: 700, padding: "2px 8px", borderRadius: "2px" }}>
                    ROG ELITE · {loggedInUser.tier.toUpperCase()} · {loggedInUser.points} ĐIỂM
                  </div>
                </div>

                <Link
                  href="/vn/account"
                  onClick={() => setUserModalOpen(false)}
                  style={{
                    background: "#222",
                    border: "1px solid #ff0036",
                    color: "#ff0036",
                    textAlign: "center",
                    padding: "12px",
                    fontSize: "13px",
                    fontWeight: 800,
                    textTransform: "uppercase",
                    letterSpacing: "1px",
                    borderRadius: "2px",
                    textDecoration: "none",
                    display: "block",
                  }}
                >
                  XEM TÀI KHOẢN & ĐƠN HÀNG →
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    clearCustomerAuth();
                    setLoggedInUser(null);
                    setAuthStatus(null);
                  }}
                  style={{
                    background: "transparent",
                    color: "#aaa",
                    border: "1px solid #444",
                    padding: "10px",
                    fontSize: "12px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    borderRadius: "2px",
                    cursor: "pointer",
                  }}
                >
                  ĐĂNG XUẤT TÀI KHOẢN
                </button>
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAuthStatus("Đang xác thực thông tin với máy chủ Backend...");
                  try {
                    const data = await unifiedLogin(authEmail.trim(), authPassword);
                    if (data.accountType === "Admin" && data.adminUser) {
                      setAuthStatus(`✓ Đăng nhập quản trị thành công! Đang chuyển sang /admin...`);
                      setTimeout(() => {
                        setUserModalOpen(false);
                        router.push("/admin");
                      }, 400);
                      return;
                    }
                    if (data.customer) {
                      setLoggedInUser(data.customer);
                      setAuthStatus(`✓ Đăng nhập thành công! Xin chào ${data.customer.fullName || data.customer.email}`);
                      setTimeout(() => setUserModalOpen(false), 1200);
                    }
                  } catch (error) {
                    setAuthStatus(
                      error instanceof Error
                        ? error.message
                        : "Không thể kết nối máy chủ xác thực."
                    );
                  }
                }}
                style={{ display: "flex", flexDirection: "column", gap: "16px" }}
              >
                {authStatus && (
                  <div style={{ background: "#20040a", border: "1px solid #ff0036", color: "#ff809b", padding: "8px 12px", fontSize: "12px", borderRadius: "2px" }}>
                    {authStatus}
                  </div>
                )}

                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#aaa", marginBottom: "6px" }}>
                    Email hoặc Tên đăng nhập Admin
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="email@example.com hoặc admin"
                    style={{
                      width: "100%",
                      padding: "12px 14px",
                      background: "#181820",
                      border: "1px solid #333",
                      color: "#fff",
                      borderRadius: "2px",
                      fontSize: "14px",
                      outline: "none",
                    }}
                  />
                  <span style={{ fontSize: "11px", color: "#666", marginTop: "4px", display: "block" }}>
                    Dùng email thành viên ROG Elite hoặc tài khoản quản trị (admin).
                  </span>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: "#aaa", marginBottom: "6px" }}>
                    Mật khẩu
                  </label>
                  <input
                    type="password"
                    required
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="••••••••"
                    style={{
                      width: "100%",
                      padding: "12px 14px",
                      background: "#181820",
                      border: "1px solid #333",
                      color: "#fff",
                      borderRadius: "2px",
                      fontSize: "14px",
                      outline: "none",
                    }}
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", color: "#888" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                    <input type="checkbox" defaultChecked /> Ghi nhớ đăng nhập
                  </label>
                  <Link href="/vn/account/forgot" onClick={() => setUserModalOpen(false)} style={{ color: "#ff0036", textDecoration: "none" }}>
                    Quên mật khẩu?
                  </Link>
                </div>

                <button
                  type="submit"
                  style={{
                    background: "#ff0036",
                    color: "#fff",
                    border: "none",
                    padding: "14px",
                    fontSize: "13px",
                    fontWeight: 800,
                    letterSpacing: "1px",
                    textTransform: "uppercase",
                    borderRadius: "2px",
                    cursor: "pointer",
                    marginTop: "8px",
                    boxShadow: "0 4px 20px rgba(255, 0, 54, 0.4)",
                  }}
                >
                  XÁC THỰC & ĐĂNG NHẬP
                </button>
              </form>
            )}

            <div style={{ marginTop: "24px", paddingTop: "20px", borderTop: "1px solid #222", textAlign: "center", fontSize: "13px", color: "#888" }}>
              Chưa có tài khoản?{" "}
              <Link
                href="/vn/account/register"
                onClick={() => setUserModalOpen(false)}
                style={{ color: "#ff0036", fontWeight: 700, textDecoration: "none" }}
              >
                Đăng ký thành viên ROG Elite →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Authentic ASUS ROG Full-screen Search Overlay */}
      <RogSearchOverlay isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
