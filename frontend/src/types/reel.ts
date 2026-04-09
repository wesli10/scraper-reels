export interface Reel {
  id: string;
  url: string;
  thumbnail_url: string;
  published_at: string;
  views: number;
  likes: number;
  comments: number;
  caption: string;
  is_shared_to_fb: boolean;
  fb_likes: number;
  fb_views: number;
}

export interface ScrapeResult {
  username: string;
  scraped_at: string;
  from_cache: boolean;
  reels: Reel[];
}
