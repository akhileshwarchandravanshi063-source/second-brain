// src/components/content/ContentCard/ContentCard.jsx
import React, { useState } from "react";
import styles from "./ContentCard.module.css";
import { Link as LinkIcon, Twitter, Image, ExternalLink, Calendar, Trash2, Loader2, Sparkles, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useDeleteItem } from "@/hooks/useDeleteItem";

const typeConfig = {
  link: { icon: LinkIcon, typeClass: styles.link, typeAccent: styles['link-accent'] },
  tweet: { icon: Twitter, typeClass: styles.tweet, typeAccent: styles['tweet-accent'] },
  photo: { icon: Image, typeClass: styles.photo, typeAccent: styles['photo-accent'] }
};

export default function ContentCard({ item, type, reason }) {
  const config = typeConfig[type];
  const Icon = config.icon;
  const [confirming, setConfirming] = useState(false);
  const deleteMutation = useDeleteItem();

  const cardClasses = `${styles.card} ${config.typeClass}`;
  const label = type.charAt(0).toUpperCase() + type.slice(1);

  const handleDelete = () => {
    deleteMutation.mutate({ id: item.id });
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3 }}
    >
      <div className={cardClasses}>
        <Link to={createPageUrl(`ItemDetail?type=${type}&id=${item.id}`)} className={styles.cardLink}>
          {type === 'photo' && item.image_url && (
            <div className={styles.photoHeader}>
              <img
                src={item.image_url}
                alt={item.title || 'Photo'}
                className={styles.photoImage}
              />
              <div className={`${styles.iconCircle} ${config.typeAccent}`}>
                <Icon className={styles.icon} />
              </div>
            </div>
          )}

          <div className={styles.cardHeader}>
            <div className={styles.headerContent}>
              <div className={styles.headerTextWrapper}>
                <h3 className={styles.title}>
                  {item.title || item.text || 'Untitled'}
                </h3>
                {type === 'tweet' && item.author && (
                  <p className={styles.author}>@{item.author.replace(/^@/, '')}</p>
                )}
              </div>
              {type !== 'photo' && (
                <div className={`${styles.iconBox} ${config.typeAccent}`}>
                  <Icon className={styles.icon} />
                </div>
              )}
            </div>
          </div>

          <div className={styles.cardContent}>
            {reason && (
              <p className={styles.reason}>
                <Sparkles className={styles.reasonIcon} />
                {reason}
              </p>
            )}

            {(item.summary || item.description) && (
              <p className={styles.summary}>
                {item.summary || item.description}
              </p>
            )}

            {(item.category || item.tags?.length > 0) && (
              <div className={styles.tagContainer}>
                {item.category && <span className={styles.categoryBadge}>{item.category}</span>}
                {(item.tags || []).slice(0, 4).map((tag, index) => (
                  <span key={index} className={styles.badge}>
                    {tag}
                  </span>
                ))}
                {item.tags?.length > 4 && (
                  <span className={styles.badgeExtra}>
                    +{item.tags.length - 4}
                  </span>
                )}
              </div>
            )}
          </div>
        </Link>

        {/* Footer sits outside the Link so its buttons don't trigger navigation */}
        <div className={styles.footer}>
          {confirming ? (
            <div className={styles.confirmRow} role="group" aria-label={`Confirm delete ${label}`}>
              <span className={styles.confirmText}>
                {deleteMutation.isError ? "Delete failed. Try again?" : `Delete this ${type}?`}
              </span>
              <div className={styles.confirmActions}>
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={() => { setConfirming(false); deleteMutation.reset(); }}
                  disabled={deleteMutation.isPending}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className={styles.confirmDeleteButton}
                  onClick={handleDelete}
                  disabled={deleteMutation.isPending}
                  autoFocus
                >
                  {deleteMutation.isPending ? <Loader2 className={styles.spinIcon} /> : <Trash2 className={styles.actionIcon} />}
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className={styles.dateInfo}>
                <Calendar className={styles.calendarIcon} />
                {format(new Date(item.created_date), "MMM d, yyyy")}
                {item.ai_status && item.ai_status !== "done" && (
                  <span className={styles.aiPending} title={item.ai_error || "Not processed by AI yet"}>
                    <AlertCircle className={styles.calendarIcon} />
                    No AI tags
                  </span>
                )}
              </div>
              <div className={styles.footerActions}>
                {type === 'link' && item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.iconButton}
                    aria-label="Open link in new tab"
                    title="Open link"
                  >
                    <ExternalLink className={styles.actionIcon} />
                  </a>
                )}
                <button
                  type="button"
                  className={`${styles.iconButton} ${styles.deleteIconButton}`}
                  onClick={() => setConfirming(true)}
                  aria-label={`Delete ${label}`}
                  title={`Delete ${label}`}
                >
                  <Trash2 className={styles.actionIcon} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
