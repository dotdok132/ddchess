package com.dotdok.ddchess;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LanChessPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
