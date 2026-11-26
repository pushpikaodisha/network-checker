import customtkinter as ctk
import socket
import threading
from scapy.all import ARP, Ether, srp
import netifaces

ctk.set_appearance_mode("dark")
ctk.set_default_color_theme("blue")

class NetworkScanner(ctk.CTk):

    def __init__(self):
        super().__init__()

        self.title("🔥 Professional Network Scanner")
        self.geometry("900x500")

        self.label = ctk.CTkLabel(self, text="Advanced Network Device Scanner", font=("Arial", 20))
        self.label.pack(pady=10)

        self.scan_button = ctk.CTkButton(self, text="Scan Network", command=self.start_scan)
        self.scan_button.pack(pady=10)

        self.output = ctk.CTkTextbox(self, width=850, height=350)
        self.output.pack(pady=10)

    def get_subnet(self):
        gws = netifaces.gateways()
        default_gateway = gws['default'][netifaces.AF_INET][0]
        return default_gateway + "/24"

    def scan_network(self, ip_range):
        arp = ARP(pdst=ip_range)
        ether = Ether(dst="ff:ff:ff:ff:ff:ff")
        packet = ether/arp

        result = srp(packet, timeout=2, verbose=0)[0]

        self.output.delete("1.0", "end")
        self.output.insert("end", "IP Address\t\tMAC Address\t\tDevice Name\n")
        self.output.insert("end", "-"*80 + "\n")

        for sent, received in result:
            ip = received.psrc
            mac = received.hwsrc
            try:
                hostname = socket.gethostbyaddr(ip)[0]
            except:
                hostname = "Unknown"

            self.output.insert("end", f"{ip}\t\t{mac}\t\t{hostname}\n")

    def start_scan(self):
        try:
            subnet = self.get_subnet()
            threading.Thread(target=self.scan_network, args=(subnet,), daemon=True).start()
        except Exception as e:
            self.output.delete("1.0", "end")
            self.output.insert("end", f"Error detecting subnet: {e}\n")

if __name__ == "__main__":
    app = NetworkScanner()
    app.mainloop()
