"use client";

import { Clapperboard } from "lucide-react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTrigger } from "./ui/dialog";

export const TrailerButton = ({ videoId, name }: { videoId: string; name: string }) => (
  <Dialog>
    <DialogTrigger asChild><Button variant="glass"><Clapperboard />Trailer</Button></DialogTrigger>
    <DialogContent wide title={`${name}: trailer`}>
      <iframe className="aspect-video w-full rounded-xl" src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`} title={`${name} trailer`} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
    </DialogContent>
  </Dialog>
);
