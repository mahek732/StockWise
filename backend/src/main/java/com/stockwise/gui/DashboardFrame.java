package com.stockwise.gui;

import com.stockwise.db.ProductDAO;
import com.stockwise.model.Product;
import java.awt.*;
import java.sql.SQLException;
import java.util.List;
import javax.swing.*;
import javax.swing.table.DefaultTableModel;

public class DashboardFrame extends JFrame {

    private final ProductDAO productDAO = new ProductDAO();

    private JLabel lblTotalProducts, lblLowStockCount, lblOutOfStockCount;
    private DefaultTableModel lowStockModel, outOfStockModel;

    private ProductPanel productPanel;
    private PurchasePanel purchasePanel;
    private SalesPanel salesPanel;

    public DashboardFrame() {
        setTitle("StockWise - Inventory & Stock Management System");
        setSize(1080, 680);
        setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        setLocationRelativeTo(null);

        JTabbedPane tabbedPane = new JTabbedPane();
        tabbedPane.setFont(new Font("SansSerif", Font.BOLD, 13));

        // Callback so changes in any tab refresh the Dashboard and other tabs
        Runnable refreshAll = () -> {
            refreshDashboardAlerts();
            productPanel.loadProducts();
            purchasePanel.refreshDropdowns();
            salesPanel.refreshProducts();
        };

        // Tab 1: Dashboard & Alerts
        JPanel dashboardTab = createDashboardPanel();

        // Tab 2, 3, 4: Feature Panels
        productPanel = new ProductPanel(refreshAll);
        purchasePanel = new PurchasePanel(refreshAll);
        salesPanel = new SalesPanel(refreshAll);

        tabbedPane.addTab("Dashboard & Alerts", dashboardTab);
        tabbedPane.addTab("Product Management", productPanel);
        tabbedPane.addTab("Purchases (Stock In)", purchasePanel);
        tabbedPane.addTab("Sales & Billing", salesPanel);

        add(tabbedPane);
        refreshDashboardAlerts();
    }

    private JPanel createDashboardPanel() {
        JPanel panel = new JPanel(new BorderLayout(12, 12));
        panel.setBorder(BorderFactory.createEmptyBorder(15, 15, 15, 15));

        // Top: Summary Cards
        JPanel summaryPanel = new JPanel(new GridLayout(1, 3, 15, 0));

        lblTotalProducts = createStatCard("Total Products", "0", new Color(41, 128, 185));
        lblLowStockCount = createStatCard("Low-Stock Alerts", "0", new Color(211, 84, 0));
        lblOutOfStockCount = createStatCard("Out-of-Stock Items", "0", new Color(192, 57, 43));

        summaryPanel.add(lblTotalProducts);
        summaryPanel.add(lblLowStockCount);
        summaryPanel.add(lblOutOfStockCount);
        panel.add(summaryPanel, BorderLayout.NORTH);

        // Center: Split View for Low-Stock & Out-of-Stock Tables
        JPanel alertsSplitPanel = new JPanel(new GridLayout(1, 2, 15, 0));

        // Left Alert Table: Low-Stock Products
        JPanel lowStockPanel = new JPanel(new BorderLayout(5, 5));
        lowStockPanel.setBorder(BorderFactory.createTitledBorder("Low-Stock Products (At or Below Minimum Level)"));
        lowStockModel = new DefaultTableModel(new String[]{"ID", "Product Name", "Available Qty", "Min Level"}, 0) {
            @Override
            public boolean isCellEditable(int r, int c) {
                return false;
            }
        };
        JTable lowStockTable = new JTable(lowStockModel);
        lowStockTable.setRowHeight(24);
        lowStockPanel.add(new JScrollPane(lowStockTable), BorderLayout.CENTER);

        // Right Alert Table: Out-of-Stock Products
        JPanel outOfStockPanel = new JPanel(new BorderLayout(5, 5));
        outOfStockPanel.setBorder(BorderFactory.createTitledBorder("Out-of-Stock Products (0 Units Left)"));
        outOfStockModel = new DefaultTableModel(new String[]{"ID", "Product Name", "Category", "Price (Rs.)"}, 0) {
            @Override
            public boolean isCellEditable(int r, int c) {
                return false;
            }
        };
        JTable outOfStockTable = new JTable(outOfStockModel);
        outOfStockTable.setRowHeight(24);
        outOfStockPanel.add(new JScrollPane(outOfStockTable), BorderLayout.CENTER);

        alertsSplitPanel.add(lowStockPanel);
        alertsSplitPanel.add(outOfStockPanel);
        panel.add(alertsSplitPanel, BorderLayout.CENTER);

        // Bottom: Manual Refresh Button
        JPanel bottomPanel = new JPanel(new FlowLayout(FlowLayout.RIGHT));
        JButton btnRefresh = new JButton("Refresh Alerts");
        btnRefresh.addActionListener(e -> refreshDashboardAlerts());
        bottomPanel.add(btnRefresh);
        panel.add(bottomPanel, BorderLayout.SOUTH);

        return panel;
    }

    private JLabel createStatCard(String title, String value, Color bgColor) {
        JLabel card = new JLabel("<html><center><span style='font-size:12px;'>" + title +
                                 "</span><br><span style='font-size:22px;'><b>" + value +
                                 "</b></span></center></html>", SwingConstants.CENTER);
        card.setOpaque(true);
        card.setBackground(bgColor);
        card.setForeground(Color.WHITE);
        card.setBorder(BorderFactory.createEmptyBorder(15, 10, 15, 10));
        return card;
    }

    private void updateStatCard(JLabel card, String title, int count) {
        card.setText("<html><center><span style='font-size:12px;'>" + title +
                     "</span><br><span style='font-size:22px;'><b>" + count +
                     "</b></span></center></html>");
    }

    public void refreshDashboardAlerts() {
        try {
            List<Product> allProducts = productDAO.getAllProducts();
            List<Product> lowStock = productDAO.getLowStockProducts();
            List<Product> outOfStock = productDAO.getOutOfStockProducts();

            updateStatCard(lblTotalProducts, "Total Products", allProducts.size());
            updateStatCard(lblLowStockCount, "Low-Stock Alerts", lowStock.size());
            updateStatCard(lblOutOfStockCount, "Out-of-Stock Items", outOfStock.size());

            lowStockModel.setRowCount(0);
            for (Product p : lowStock) {
                lowStockModel.addRow(new Object[]{
                    p.getProductId(),
                    p.getProductName(),
                    p.getQuantity(),
                    p.getMinimumStockLevel()
                });
            }

            outOfStockModel.setRowCount(0);
            for (Product p : outOfStock) {
                outOfStockModel.addRow(new Object[]{
                    p.getProductId(),
                    p.getProductName(),
                    p.getCategory(),
                    String.format("%.2f", p.getPrice())
                });
            }
        } catch (SQLException ex) {
            JOptionPane.showMessageDialog(this, "Error refreshing dashboard: " + ex.getMessage());
        }
    }

    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            new DashboardFrame().setVisible(true);
        });
    }
}