"""Perspective views out of the 360 strip (equirectangular, centred on our gate = yaw 0)."""
import json, os
import cv2
import numpy as np


class Pano:
    def __init__(self, img, meta):
        self.img = img
        self.PH, self.PW = img.shape[:2]
        self.EL = meta['EL']
        self.pad = np.hstack([img[:, -4:], img, img[:, :4]])

    @staticmethod
    def load(wd, name='pano_raw.png'):
        return Pano(cv2.imread(os.path.join(wd, name)), json.load(open(os.path.join(wd, 'cams.json'))))

    def rays(self, w, h, f, yaw, pitch):
        """world rays (x right, y down, z forward at yaw 0) for a w x h view with focal f; yaw/pitch in degrees"""
        xs = ((np.arange(w) + 0.5 - w / 2) / f).astype(np.float32)
        ys = ((np.arange(h) + 0.5 - h / 2) / f).astype(np.float32)
        X, Y = np.meshgrid(xs, ys)
        d = np.stack([X, Y, np.ones_like(X)], -1)
        p, q = np.radians(pitch), np.radians(yaw)
        Rx = np.array([[1, 0, 0], [0, np.cos(p), -np.sin(p)], [0, np.sin(p), np.cos(p)]])
        Ry = np.array([[np.cos(q), 0, np.sin(q)], [0, 1, 0], [-np.sin(q), 0, np.cos(q)]])
        return d @ (Ry @ Rx).T.astype(np.float32)

    def to_uv(self, d):
        th = np.arctan2(d[..., 0], d[..., 2])
        ph = np.arcsin(np.clip(-d[..., 1] / np.linalg.norm(d, axis=-1), -1, 1))
        u = (th + np.pi) / (2 * np.pi) * self.PW - 0.5
        v = (self.EL - ph) / (2 * self.EL) * self.PH - 0.5
        return u, v

    def view(self, w, h, f, yaw, pitch, img=None):
        u, v = self.to_uv(self.rays(w, h, f, yaw, pitch))
        src = self.pad if img is None else np.hstack([img[:, -4:], img, img[:, :4]])
        mx = (np.mod(u, self.PW) + 4).astype(np.float32)
        my = v.astype(np.float32)
        return cv2.remap(src, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
