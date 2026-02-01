import { useEffect, useState, useRef } from "react";
import ChatbotIcon from "./components/ChatbotIcon.jsx";
import ChatForm from "./components/ChatForm.jsx";
import ChatMessage from "./components/ChatMessage.jsx";
import axios from "axios";

const App = () => {
  const [chatHistory, setChatHistory] = useState([]);
  const [showChatbot, setShowChatbot] = useState(false);
  const chatBodyRef = useRef();

  const generateBotResponse = async (history) => {
    const updateHistory = (text) => {
      setChatHistory((prev) => [
        ...prev.filter((msg) => msg.text !== "Thinking..."),
        { role: "model", text },
      ]);
    };

    try {
      // Call backend proxy to avoid CORS and avoid exposing API keys in browser
      const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:9999";
      const response = await axios.post(
        `${backendUrl}/chatbot/chat`,
        { history },
        { headers: { "Content-Type": "application/json" } }
      );

      const botText = response.data?.data?.text?.trim?.() || "";
      if (!botText) {
        updateHistory(
          "Xin lỗi, chatbot hiện không trả về nội dung. Vui lòng kiểm tra cấu hình backend."
        );
        return;
      }
      updateHistory(botText);
    } catch (error) {
      console.error("Error generating bot response:", error);
      const status = error?.response?.status;
      const msg = error?.response?.data?.message || error?.message || "Unknown error";
      if (status) {
        updateHistory(`Xin lỗi, chatbot lỗi (HTTP ${status}): ${msg}`);
      } else {
        updateHistory(`Xin lỗi, chatbot lỗi: ${msg}`);
      }
    }
  };

  useEffect(() => {
    if (chatBodyRef.current) {
      chatBodyRef.current.scrollTo({
        top: chatBodyRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [chatHistory]);

  return (
    <>
      {/* Centered welcome message */}
      <div
        style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: "100%",
          textAlign: "center",
          fontSize: "2.4rem",
          color: "#6d4fc2",
          fontWeight: 700,
          letterSpacing: "0.5px",
          zIndex: 10,
          pointerEvents: "none",
        }}
      >
        Welcome to the AI ChatBot Demo!
        <br />
        Ask anything, get instant answers.
      </div>

      <div className={`container ${showChatbot ? "show" : ""}`}>
        <button onClick={() => setShowChatbot(!showChatbot)} id="chatbot-toggler">
          <span className="material-symbols-rounded">
            {showChatbot ? "close" : "mode_comment"}
          </span>
        </button>

        <div className="chatbot-popup">
          <div className="chat-header">
            <div className="header-info">
              <ChatbotIcon />
              <h3>LiquidAI Assistant</h3>
              <p>Powered by LFM-2.5</p>
            </div>
            <button
              onClick={() => setShowChatbot(false)}
              className="material-symbols-rounded"
            >
              close
            </button>
          </div>

          <div ref={chatBodyRef} className="chat-body">
            <div className="message bot-message">
              <ChatbotIcon />
              <p className="message-text">
                Chào bạn! 🧐 <br /> Tôi là trợ lý LiquidAI. Tôi có thể giúp gì cho bạn hôm nay?
              </p>
            </div>

            {chatHistory.map((chat, index) => (
              <ChatMessage key={index} chat={chat} />
            ))}
          </div>

          <div className="chat-footer">
            <ChatForm
              chatHistory={chatHistory}
              setChatHistory={setChatHistory}
              generateBotResponse={generateBotResponse}
            />
          </div>
        </div>
      </div>
    </>
  );
};

export default App;

