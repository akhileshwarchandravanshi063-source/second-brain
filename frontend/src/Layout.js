// src/Layout.jsx
import React from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Brain, Home, Plus, Search, Image, Link as LinkIcon, Twitter } from "lucide-react";
import styles from './Layout.module.css'; // <-- Import the styles

// Assuming Sidebar components also accept 'className' and apply styles via modules
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const navigationItems = [
  {
    title: "Dashboard",
    url: createPageUrl("Dashboard"),
    icon: Home,
  },
  {
    title: "Add Content",
    url: createPageUrl("AddContent"),
    icon: Plus,
  },
];

export default function Layout({ children }) {
  const location = useLocation();

  return (
    <SidebarProvider>
      <div className={styles.pageWrapper}>
        <Sidebar className={styles.sidebar}>
          <SidebarHeader className={styles.sidebarHeader}>
            <div className={styles.logoGroup}>
              <div className={styles.logoCircle}>
                <Brain className={styles.logoIcon} />
              </div>
              <div>
                <h2 className={styles.appName}>AI Second Brain</h2>
                <p className={styles.appSubtitle}>Your Knowledge Vault</p>
              </div>
            </div>
          </SidebarHeader>
          
          <SidebarContent className={styles.sidebarContent}>
            <SidebarGroup>
              <SidebarGroupLabel className={styles.groupLabel}>
                Navigation
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navigationItems.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton 
                        asChild 
                        className={`${styles.navItemButton} ${
                          location.pathname === item.url ? styles.navItemActive : styles.navItemInactive
                        }`}
                      >
                        <Link to={item.url} className={styles.navLink}>
                          <item.icon className={styles.navIcon} />
                          <span className={styles.navText}>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel className={`${styles.groupLabel} ${styles.quickStatsLabel}`}>
                Quick Stats
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <div className={styles.quickStatsGroup}>
                  {/* Link Stats */}
                  <div className={styles.statItem}>
                    <div className={`${styles.statIconCircle} ${styles.statLinkAccent}`}>
                      <LinkIcon className={styles.statIcon} />
                    </div>
                    <span className={styles.statText}>Links</span>
                  </div>
                  {/* Tweet Stats */}
                  <div className={styles.statItem}>
                    <div className={`${styles.statIconCircle} ${styles.statTweetAccent}`}>
                      <Twitter className={styles.statIcon} />
                    </div>
                    <span className={styles.statText}>Tweets</span>
                  </div>
                  {/* Photo Stats */}
                  <div className={styles.statItem}>
                    <div className={`${styles.statIconCircle} ${styles.statPhotoAccent}`}>
                      <Image className={styles.statIcon} />
                    </div>
                    <span className={styles.statText}>Photos</span>
                  </div>
                </div>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className={styles.sidebarFooter}>
            <div className={styles.footerTextCenter}>
              <p className={styles.footerText}>Powered by AI</p>
              <p className={styles.footerAccent}>Semantic Knowledge Search</p>
            </div>
          </SidebarFooter>
        </Sidebar>

        <main className={styles.mainContent}>
          <header className={styles.mainHeader}>
            <div className={styles.headerFlex}>
              <SidebarTrigger className={styles.sidebarTrigger} />
              <div className={styles.mobileTitleGroup}>
                <Brain className={styles.mobileIcon} />
                <h1 className={styles.mobileTitle}>AI Second Brain</h1>
              </div>
            </div>
          </header>

          <div className={styles.mainBody}>
            {children}
          </div>
        </main>
      </div>
    </SidebarProvider>
  );
}