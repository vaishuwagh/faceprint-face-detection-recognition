"""Optional OS mouse companion. System control is disabled unless explicitly enabled."""
import argparse
import math
import cv2
import mediapipe as mp


def main():
    parser = argparse.ArgumentParser(description="Control the pointer with an index finger; pinch to click.")
    parser.add_argument("--enable-system-control", action="store_true", help="Allow this script to move/click the OS pointer. Without this flag it only previews gestures.")
    args = parser.parse_args()

    pyautogui = None
    if args.enable_system_control:
        import pyautogui as pg
        pg.FAILSAFE = True
        pg.PAUSE = 0.02
        pyautogui = pg

    hands_api = mp.solutions.hands
    drawing = mp.solutions.drawing_utils
    screen_w, screen_h = pyautogui.size() if pyautogui else (1920, 1080)
    cap = cv2.VideoCapture(0)
    if not cap.isOpened():
        raise RuntimeError("Could not open a webcam.")
    last_point = None
    was_pinched = False
    print("Gesture Pilot running. Press Q or ESC to stop.")
    if not pyautogui:
        print("Preview only: rerun with --enable-system-control to move/click the system pointer.")
    try:
        with hands_api.Hands(model_complexity=0, max_num_hands=1, min_detection_confidence=0.6, min_tracking_confidence=0.55) as hands:
            while True:
                ok, frame = cap.read()
                if not ok:
                    break
                frame = cv2.flip(frame, 1)
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                result = hands.process(rgb)
                pinched = False
                if result.multi_hand_landmarks:
                    landmarks = result.multi_hand_landmarks[0].landmark
                    drawing.draw_landmarks(frame, result.multi_hand_landmarks[0], hands_api.HAND_CONNECTIONS)
                    index_tip, thumb_tip = landmarks[8], landmarks[4]
                    palm = math.hypot(landmarks[5].x - landmarks[17].x, landmarks[5].y - landmarks[17].y)
                    pinch_gap = math.hypot(index_tip.x - thumb_tip.x, index_tip.y - thumb_tip.y)
                    pinched = pinch_gap < max(0.035, palm * 0.42)
                    target = (int(index_tip.x * screen_w), int(index_tip.y * screen_h))
                    last_point = target if last_point is None else (int(last_point[0] * .65 + target[0] * .35), int(last_point[1] * .65 + target[1] * .35))
                    if pyautogui:
                        pyautogui.moveTo(*last_point, duration=0)
                        if pinched and not was_pinched:
                            pyautogui.click()
                    cv2.putText(frame, "PINCH: CLICK" if pinched else "INDEX: MOVE", (18, 35), cv2.FONT_HERSHEY_SIMPLEX, .8, (80, 230, 180), 2)
                    cv2.circle(frame, (int(index_tip.x * frame.shape[1]), int(index_tip.y * frame.shape[0])), 9, (255, 255, 255), -1)
                else:
                    last_point = None
                    cv2.putText(frame, "Show one hand", (18, 35), cv2.FONT_HERSHEY_SIMPLEX, .8, (180, 190, 205), 2)
                was_pinched = pinched
                cv2.imshow("Gesture Pilot · Q / ESC to quit", frame)
                key = cv2.waitKey(1) & 0xFF
                if key in (ord("q"), 27):
                    break
    finally:
        cap.release()
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
