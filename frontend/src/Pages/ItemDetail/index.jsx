// src/Pages/ItemDetail/index.jsx
import React, { useState } from "react";
import { vaultApi } from "@/api/vaultApi";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { ArrowLeft, ExternalLink, Calendar, User, Link as LinkIcon, Twitter, Image, Trash2, Loader2, AlertTriangle, RefreshCw } from "lucide-react";
import { useDeleteItem } from "@/hooks/useDeleteItem";
import { format } from "date-fns";

import { Button } from "@/Components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/Components/ui/card";
import { Badge } from "@/Components/ui/badge";
import { Skeleton } from "@/Components/ui/skeleton";

import styles from "./ItemDetail.module.css";

export default function ItemDetail() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const id = searchParams.get("id");

  const { data: item, isLoading, error } = useQuery({
    queryKey: ["item", id],
    queryFn: () => vaultApi.getItem(id),
    enabled: !!id,
    retry: false,
  });
  const type = item?.type || searchParams.get("type");

  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const deleteMutation = useDeleteItem({
    onSuccess: () => navigate(createPageUrl("Dashboard")),
  });

  const retryMutation = useMutation({
    mutationFn: () => vaultApi.reEnrich(id),
    onSuccess: (updated) => {
      queryClient.setQueryData(["item", id], updated);
      queryClient.invalidateQueries({ queryKey: ["items"] });
    },
  });

  // Map types to semantic styles defined in the CSS module
  const typeConfig = {
    link: { icon: LinkIcon, label: "Link", classAccent: styles.linkAccent },
    tweet: { icon: Twitter, label: "Tweet", classAccent: styles.tweetAccent },
    photo: { icon: Image, label: "Photo", classAccent: styles.photoAccent }
  };

  const config = typeConfig[type] || typeConfig.link;
  const Icon = config.icon;

  if (isLoading) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.maxwWrapper}>
          <Skeleton className={styles.loadingButton} />
          <Skeleton className={styles.loadingCard} />
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className={styles.loadingContainer}>
        <div className={styles.maxwWrapper}>
          <p>{error?.message || "Item not found"}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.detailContainer}>
      <div className={styles.maxwWrapper}>
        <div className={styles.topBar}>
          <Button
            variant="outline"
            onClick={() => navigate(createPageUrl("Dashboard"))}
            className={styles.backButton}
          >
            <ArrowLeft className={styles.backIcon} />
            Back to Dashboard
          </Button>

          {confirmingDelete ? (
            <div className={styles.confirmGroup} role="group" aria-label="Confirm delete">
              <span className={styles.confirmText}>
                {deleteMutation.isError
                  ? "Delete failed. Try again?"
                  : `Delete this ${config.label.toLowerCase()} permanently?`}
              </span>
              <Button
                variant="outline"
                onClick={() => { setConfirmingDelete(false); deleteMutation.reset(); }}
                disabled={deleteMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                className={styles.deleteButton}
                onClick={() => deleteMutation.mutate({ id })}
                disabled={deleteMutation.isPending}
                autoFocus
              >
                {deleteMutation.isPending
                  ? <Loader2 className={`${styles.backIcon} ${styles.spinIcon}`} />
                  : <Trash2 className={styles.backIcon} />}
                Delete
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              onClick={() => setConfirmingDelete(true)}
              className={styles.deleteOutlineButton}
            >
              <Trash2 className={styles.backIcon} />
              Delete
            </Button>
          )}
        </div>

        {item.ai_status && item.ai_status !== "done" && (
          <div className={styles.aiNotice} role="status">
            <AlertTriangle className={styles.aiNoticeIcon} />
            <div className={styles.aiNoticeBody}>
              <p className={styles.aiNoticeTitle}>
                {item.ai_status === "skipped" ? "Not processed by AI yet" : "AI processing failed"}
              </p>
              <p className={styles.aiNoticeText}>
                {retryMutation.isError ? retryMutation.error.message : item.ai_error}
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => retryMutation.mutate()}
              disabled={retryMutation.isPending}
              className={styles.retryButton}
            >
              {retryMutation.isPending
                ? <Loader2 className={`${styles.backIcon} ${styles.spinIcon}`} />
                : <RefreshCw className={styles.backIcon} />}
              {retryMutation.isPending ? "Processing..." : "Retry AI"}
            </Button>
          </div>
        )}

        <Card className={styles.itemCard}>
          {type === 'photo' && item.image_url && (
            <div className={styles.photoWrapper}>
              <img 
                src={item.image_url} 
                alt={item.title} 
                className={styles.photoImage}
              />
            </div>
          )}

          <CardHeader className={styles.cardHeader}>
            <div className={styles.headerFlex}>
              <div className={styles.headerTextWrapper}>
                <div className={styles.typeIndicatorGroup}>
                  <div className={`${styles.typeIconCircle} ${config.classAccent}`}>
                    <Icon className={styles.typeIcon} />
                  </div>
                  <Badge variant="secondary" className={config.classAccent}>
                    {config.label}
                  </Badge>
                </div>
                <CardTitle className={styles.itemTitle}>
                  {item.title || (type === "tweet" ? `Tweet${item.author ? ` by @${item.author}` : ""}` : "Untitled")}
                </CardTitle>
              </div>
            </div>
          </CardHeader>

          <CardContent className={styles.cardContent}>
            {type === 'link' && (
              <>
                <div>
                  <h3 className={styles.sectionHeader}>URL</h3>
                  <a 
                    href={item.url} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className={styles.linkUrl}
                  >
                    {item.url}
                    <ExternalLink className={styles.externalIcon} />
                  </a>
                </div>
                {item.summary && (
                  <div>
                    <h3 className={styles.sectionHeader}>AI SUMMARY</h3>
                    <p className={styles.sectionText}>{item.summary}</p>
                  </div>
                )}
              </>
            )}

            {/* --- Tweet Content --- */}
            {type === 'tweet' && (
              <>
                <div>
                  <h3 className={styles.sectionHeader}>TWEET CONTENT</h3>
                  <p className={styles.tweetText}>{item.text}</p>
                </div>
                <div className={styles.tweetGrid}>
                  {item.author && (
                    <div>
                      <h3 className={styles.sectionHeader}>AUTHOR</h3>
                      <p className={styles.sectionTextIcon}>
                        <User className={styles.smallIcon} />
                        @{item.author.replace(/^@/, '')}
                      </p>
                    </div>
                  )}
                  {item.tweet_date && (
                    <div>
                      <h3 className={styles.sectionHeader}>POSTED</h3>
                      <p className={styles.sectionText}>
                        {format(new Date(item.tweet_date), "MMM d, yyyy")}
                      </p>
                    </div>
                  )}
                </div>
                {item.category && (
                  <div>
                    <h3 className={styles.sectionHeader}>CATEGORY</h3>
                    <Badge className={styles.tweetCategoryBadge}>{item.category}</Badge>
                  </div>
                )}
                {item.tweet_url && (
                  <div>
                    <h3 className={styles.sectionHeader}>ORIGINAL TWEET</h3>
                    <a 
                      href={item.tweet_url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className={styles.linkUrl}
                    >
                      View on Twitter
                      <ExternalLink className={styles.externalIcon} />
                    </a>
                  </div>
                )}
              </>
            )}

            {/* --- Photo Content --- */}
            {type === 'photo' && item.description && (
              <div>
                <h3 className={styles.sectionHeader}>AI DESCRIPTION</h3>
                <p className={styles.sectionText}>{item.description}</p>
              </div>
            )}

            {/* --- Common Sections --- */}
            {item.tags && item.tags.length > 0 && (
              <div>
                <h3 className={`${styles.sectionHeader} ${styles.tagHeader}`}>TAGS</h3>
                <div className={styles.tagContainer}>
                  {item.tags.map((tag, index) => (
                    <Badge 
                      key={index} 
                      variant="secondary"
                      className={styles.tagBadge}
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {item.notes && (
              <div>
                <h3 className={styles.sectionHeader}>PERSONAL NOTES</h3>
                <p className={`${styles.sectionText} ${styles.notesText}`}>{item.notes}</p>
              </div>
            )}

            <div className={styles.dateFooter}>
              <div className={styles.dateInfo}>
                <Calendar className={styles.smallIcon} />
                Added on {format(new Date(item.created_date), "MMMM d, yyyy 'at' h:mm a")}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}