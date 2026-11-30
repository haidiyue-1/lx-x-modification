import { createContext, createElement, useContext, type ReactNode } from 'react'

/**
 * Height reserved for the bottom tab bar. PlayerBar and the list safe-padding
 * hooks read this so the mini player sits above the tab bar instead of behind it.
 */
export const BOTTOM_NAV_HEIGHT = 56

const BottomNavHeightContext = createContext(0)

export const useBottomNavHeight = () => useContext(BottomNavHeightContext)

export const BottomNavHeightProvider = ({
  children,
  height = BOTTOM_NAV_HEIGHT,
}: {
  children: ReactNode
  height?: number
}) => createElement(BottomNavHeightContext.Provider, { value: height }, children)
