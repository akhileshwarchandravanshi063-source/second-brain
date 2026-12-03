// src/Pages/Dashboard/index.jsx
import React, { useState } from "react";
import { vaultApi } from "@/api/vaultApi";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/Components/ui/button";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Plus, Sparkles, Inbox, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import SearchBar from "@/Components/search/SearchBar";
import FilterBar from "@/Components/content/FilterBar";
import ContentCard from "@/Components/content/ContentCard";

import styles from "./Dashboard.module.css";

export default function Dashboard() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  // [{ id, reason }] in relevance order. Items are looked up from live data,
  // so deleted items disappear from search results immediately.
  const [searchHits, setSearchHits] = useState(null);
  const [searchNotice, setSearchNotice] = useState(null);
  const [activeFilter, setActiveFilter] = useState("all");

  const { data: items = [], isLoading, error: loadError } = useQuery({
    queryKey: ["items"],
    queryFn: () => vaultApi.listItems(),
  });

  const { data: health } = useQuery({
    queryKey: ["health"],
    queryFn: vaultApi.health,
    staleTime: 60_000,
    retry: false,
  });

  const handleSearch = async (query) => {
    setIsSearching(true);
    setSearchQuery(query);
    setSearchHits(null);
    setSearchNotice(null);
    try {
      const { results, warning } = await vaultApi.search(query);
      setSearchHits(results.map((r) => ({ id: r.item.id, reason: r.reason })));
      setSearchNotice(warning);
    } catch (error) {
      setSearchHits([]);
      setSearchNotice(error.message);
    }
    setIsSearching(false);
  };

  const clearSearch = () => {
    setSearchQuery("");
    setSearchHits(null);
    setSearchNotice(null);
  };

  const itemsById = new Map(items.map((item) => [item.id, item]));
  const visible = searchHits
    ? searchHits
        .filter((hit) => itemsById.has(hit.id))
        .map((hit) => ({ item: itemsById.get(hit.id), reason: hit.reason }))
    : items.map((item) => ({ item, reason: null }));

  const filteredContent =
    activeFilter === "all" ? visible : visible.filter(({ item }) => item.type === activeFilter);

  const totalItems = items.length;

  return (
    <div className={styles.dashboardContainer}>
      <div className={styles.maxwWrapper}>
        {/* Header */}
        <div className={styles.headerGroup}>
          <div className={styles.headerTitleBlock}>
            <h1 className={styles.pageTitle}>
              <Sparkles className={styles.sparkleIcon} />
              Your Knowledge Vault
            </h1>
            <p className={styles.subtitle}>
              Search through {totalItems} {totalItems === 1 ? "item" : "items"} using natural language
            </p>
          </div>
          <Link to={createPageUrl("AddContent")}>
            <Button className={styles.addButton}>
              <Plus className={styles.plusIcon} />
              Add Content
            </Button>
          </Link>
        </div>

        {health && !health.ai && (
          <div className={styles.noticeBanner} role="status">
            <AlertTriangle className={styles.noticeIcon} />
            <span>
              AI isn't connected, so new items won't get summaries or tags and search uses
              similarity only. Add a free <code>GEMINI_API_KEY</code> (or{" "}
              <code>ANTHROPIC_API_KEY</code>) to <code>backend/.env</code> and restart the backend.
            </span>
          </div>
        )}

        {loadError && (
          <div className={`${styles.noticeBanner} ${styles.errorBanner}`} role="alert">
            <AlertTriangle className={styles.noticeIcon} />
            <span>{loadError.message}</span>
          </div>
        )}

        {/* Search Bar */}
        <div className={styles.searchBarWrapper}>
          <SearchBar onSearch={handleSearch} isSearching={isSearching} />
          {searchQuery && (
            <div className={styles.searchStatus}>
              <p className={styles.statusText}>
                {isSearching ? "Searching for" : "Showing results for"}:{" "}
                <span className={styles.statusQuery}>"{searchQuery}"</span>
              </p>
              <Button variant="ghost" size="sm" onClick={clearSearch} className={styles.clearButton}>
                Clear search
              </Button>
            </div>
          )}
          {searchNotice && <p className={styles.searchNotice}>{searchNotice}</p>}
        </div>

        {/* Filters */}
        <FilterBar activeFilter={activeFilter} onFilterChange={setActiveFilter} />

        {/* Content Grid */}
        {isLoading || isSearching ? (
          <div className={styles.contentGrid}>
            {[...Array(6)].map((_, i) => (
              <div key={i} className={styles.loadingCardPlaceholder} />
            ))}
          </div>
        ) : filteredContent.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className={styles.emptyState}
          >
            <div className={styles.emptyIconCircle}>
              <Inbox className={styles.emptyIcon} />
            </div>
            <h3 className={styles.emptyTitle}>
              {searchQuery ? "No results found" : totalItems ? "Nothing here yet" : "No content yet"}
            </h3>
            <p className={styles.emptyText}>
              {searchQuery
                ? "Try describing it differently, or clear the filters"
                : totalItems
                  ? "No items of this type yet"
                  : "Start building your second brain by adding links, tweets, and photos"}
            </p>
            {!searchQuery && (
              <Link to={createPageUrl("AddContent")}>
                <Button className={styles.emptyAddButton}>
                  <Plus className={styles.plusIcon} />
                  {totalItems ? "Add Content" : "Add Your First Item"}
                </Button>
              </Link>
            )}
          </motion.div>
        ) : (
          <div className={styles.contentGrid}>
            <AnimatePresence>
              {filteredContent.map(({ item, reason }) => (
                <ContentCard key={item.id} item={item} type={item.type} reason={reason} />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
