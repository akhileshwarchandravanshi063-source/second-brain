// src/Pages/AddContent/index.jsx
import React, { useState } from "react";
import { vaultApi } from "@/api/vaultApi";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Link as LinkIcon, Twitter, Image, ArrowLeft, Sparkles, Loader2 } from "lucide-react";

import { Button } from "@/Components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/Components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/Components/ui/tabs";
import { Input } from "@/Components/ui/input";
import { Textarea } from "@/Components/ui/textarea";
import { Label } from "@/Components/ui/label";
import { Alert, AlertDescription } from "@/Components/ui/alert";

import styles from "./AddContent.module.css";

export default function AddContent() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("link");
  const [isEnriching, setIsEnriching] = useState(false);
  const [error, setError] = useState(null);

  const [linkData, setLinkData] = useState({ url: "", notes: "" });
  const [tweetData, setTweetData] = useState({ text: "", author: "", tweet_date: "", tweet_url: "", notes: "" });
  const [photoData, setPhotoData] = useState({ title: "", file: null, notes: "" });

  /**
   * Saves through the backend, which fetches content, asks Claude for
   * metadata and indexes the item for search. If the AI step didn't run,
   * open the item so the user sees why and can retry.
   */
  const save = async (createFn) => {
    setIsEnriching(true);
    setError(null);
    try {
      const item = await createFn();
      queryClient.invalidateQueries({ queryKey: ["items"] });
      navigate(
        item.ai_status === "done"
          ? createPageUrl("Dashboard")
          : createPageUrl(`ItemDetail?type=${item.type}&id=${item.id}`)
      );
    } catch (err) {
      setError(err.message);
      setIsEnriching(false);
    }
  };

  const handleLinkSubmit = (e) => {
    e.preventDefault();
    save(() => vaultApi.createLink(linkData));
  };

  const handleTweetSubmit = (e) => {
    e.preventDefault();
    if (!tweetData.text.trim() && !tweetData.tweet_url.trim()) {
      setError("Paste the tweet's text, or a link to the tweet.");
      return;
    }
    save(() => vaultApi.createTweet(tweetData));
  };

  const handlePhotoSubmit = (e) => {
    e.preventDefault();
    if (!photoData.file) {
      setError("Please choose a photo to upload.");
      return;
    }
    save(() => vaultApi.createPhoto(photoData));
  };

  // Common button content for submit buttons
  const submitButtonContent = isEnriching ? (
      <>
        <Loader2 className={styles.loaderIcon} />
        AI is enriching your {activeTab}...
      </>
    ) : (
      <>
        <Sparkles className={styles.sparkleIcon} />
        Add {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
      </>
  );


  return (
    <div className={styles.pageContainer}>
      <div className={styles.maxwWrapper}>
        
        {/* Back Button and Title */}
        <div className={styles.headerGroup}>
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate(createPageUrl("Dashboard"))}
            className={styles.backButton}
          >
            <ArrowLeft className={styles.arrowIcon} />
          </Button>
          <div>
            <h1 className={styles.pageTitle}>Add to Your Vault</h1>
            <p className={styles.subtitle}>AI will automatically enrich your content</p>
          </div>
        </div>

        {error && (
          <Alert variant="destructive" className={styles.errorAlert}>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Card className={styles.contentCard}>
          <CardHeader className={styles.cardHeader}>
            <CardTitle className={styles.cardTitle}>
              <Sparkles className={styles.sparkleTitleIcon} />
              Choose Content Type
            </CardTitle>
          </CardHeader>
          
          <CardContent className={styles.cardContent}>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className={styles.tabsList}>
                <TabsTrigger value="link" className={styles.tabTrigger}>
                  <LinkIcon className={styles.tabIcon} />
                  Link
                </TabsTrigger>
                <TabsTrigger value="tweet" className={styles.tabTrigger}>
                  <Twitter className={styles.tabIcon} />
                  Tweet
                </TabsTrigger>
                <TabsTrigger value="photo" className={styles.tabTrigger}>
                  <Image className={styles.tabIcon} />
                  Photo
                </TabsTrigger>
              </TabsList>

              <TabsContent value="link">
                <form onSubmit={handleLinkSubmit} className={styles.form}>
                  <div>
                    <Label htmlFor="url">URL *</Label>
                    <Input
                      id="url"
                      type="url"
                      placeholder="https://example.com/article"
                      value={linkData.url}
                      onChange={(e) => setLinkData({ ...linkData, url: e.target.value })}
                      required
                      disabled={isEnriching}
                    />
                  </div>
                  <div>
                    <Label htmlFor="link-notes">Personal Notes</Label>
                    <Textarea
                      id="link-notes"
                      placeholder="Add your thoughts..."
                      value={linkData.notes}
                      onChange={(e) => setLinkData({ ...linkData, notes: e.target.value })}
                      disabled={isEnriching}
                    />
                  </div>
                  <Button
                    type="submit"
                    className={styles.submitButton}
                    disabled={isEnriching}
                  >
                    {submitButtonContent}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="tweet">
                <form onSubmit={handleTweetSubmit} className={styles.form}>
                  <div>
                    <Label htmlFor="tweet-text">Tweet Text</Label>
                    <Textarea
                      id="tweet-text"
                      placeholder="Paste the tweet content here, or just paste the tweet's link below..."
                      value={tweetData.text}
                      onChange={(e) => setTweetData({ ...tweetData, text: e.target.value })}
                      disabled={isEnriching}
                      rows={4}
                    />
                  </div>
                  <div className={styles.formGrid}>
                    <div>
                      <Label htmlFor="author">Author</Label>
                      <Input id="author" placeholder="@username" value={tweetData.author} onChange={(e) => setTweetData({ ...tweetData, author: e.target.value })} disabled={isEnriching} />
                    </div>
                    <div>
                      <Label htmlFor="tweet-date">Date</Label>
                      <Input id="tweet-date" type="date" value={tweetData.tweet_date} onChange={(e) => setTweetData({ ...tweetData, tweet_date: e.target.value })} disabled={isEnriching} />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="tweet-url">Tweet URL</Label>
                    <Input id="tweet-url" type="url" placeholder="https://x.com/user/status/... (text and author are fetched for you)" value={tweetData.tweet_url} onChange={(e) => setTweetData({ ...tweetData, tweet_url: e.target.value })} disabled={isEnriching} />
                  </div>
                  <div>
                    <Label htmlFor="tweet-notes">Personal Notes</Label>
                    <Textarea id="tweet-notes" placeholder="Add your thoughts..." value={tweetData.notes} onChange={(e) => setTweetData({ ...tweetData, notes: e.target.value })} disabled={isEnriching} />
                  </div>
                  <Button type="submit" className={styles.submitButton} disabled={isEnriching}>
                    {submitButtonContent}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="photo">
                <form onSubmit={handlePhotoSubmit} className={styles.form}>
                  <div>
                    <Label htmlFor="photo-title">Title</Label>
                    <Input id="photo-title" placeholder="Give your photo a title..." value={photoData.title} onChange={(e) => setPhotoData({ ...photoData, title: e.target.value })} disabled={isEnriching} />
                  </div>
                  <div>
                    <Label htmlFor="photo-file">Upload Photo *</Label>
                    <Input id="photo-file" type="file" accept="image/*" onChange={(e) => setPhotoData({ ...photoData, file: e.target.files[0] })} required disabled={isEnriching} />
                  </div>
                  <div>
                    <Label htmlFor="photo-notes">Personal Notes</Label>
                    <Textarea id="photo-notes" placeholder="Add your thoughts..." value={photoData.notes} onChange={(e) => setPhotoData({ ...photoData, notes: e.target.value })} disabled={isEnriching} />
                  </div>
                  <Button type="submit" className={styles.submitButton} disabled={isEnriching}>
                    {submitButtonContent}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* AI Enhancement Info Block */}
        <div className={styles.infoBlock}>
          <h3 className={styles.infoTitle}>
            <Sparkles className={styles.infoIcon} />
            AI Enhancement
          </h3>
          <p className={styles.infoText}>
            When you add content, AI automatically generates summaries, categories, and tags to make searching easier later.
          </p>
        </div>
      </div>
    </div>
  );
}